import { sql } from './db';
import { revalidatePath } from 'next/cache';

// =============================================================
// TYPES
// =============================================================
export interface Package {
  id: number;
  slug: string;
  name: string;
  duration_hours: number;
  duration_label: string;
  price: number;
  old_price: number | null;
  sale_badge: string | null;
  price_note: string | null;
  featured: boolean;
  ribbon: string | null;
  features: Array<{ text: string }>;
  sort_order: number;
  published: boolean;
}

export interface Extra {
  id: number;
  slug: string;
  name: string;
  price: number;
  sort_order: number;
  published: boolean;
}

export interface Review {
  id: number;
  reviewer_name: string;
  reviewer_initial: string | null;
  avatar_variant: number;
  event_type: string;
  location: string;
  region: string | null;
  rating: number;
  text: string;
  sort_order: number;
  published?: boolean;
  reviewer_email?: string | null;
  submission_source?: 'admin' | 'public';
  created_at?: string;
}

/** Payload the PUBLIC review form submits. */
export interface PublicReviewInput {
  reviewer_name: string;
  reviewer_email?: string;
  event_type: string;
  location: string;
  rating: number;
  text: string;
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  sort_order: number;
}

export interface Reservation {
  id: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  event_date: string;
  event_time: string;
  event_location: string;
  event_type: string;
  event_purpose: string | null;
  package_id: number | null;
  package_name_snapshot: string;
  package_price_snapshot: number | null;
  extras_snapshot: Array<{ name: string; price: number }>;
  frame_text: string | null;
  logo_url: string | null;
  notes: string | null;
  status: 'pending' | 'confirmed' | 'rejected' | 'completed' | 'cancelled';
  internal_notes: string | null;
  rejection_reason: string | null;
  handled_by_user_id: number | null;
  handled_at: string | null;
  google_event_ids: Record<string, string>;
  created_at: string;
  updated_at: string;
}

export interface ReservationInput {
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  event_date: string;
  event_time: string;
  event_location: string;
  event_type: string;
  event_purpose?: string;
  package_id?: number;
  package_name_snapshot: string;
  package_price_snapshot?: number;
  extras_snapshot?: Array<{ name: string; price: number }>;
  frame_text?: string;
  notes?: string;
}

export type SettingsMap = Record<string, string>;

// =============================================================
// PUBLIC READ QUERIES
// =============================================================

export async function getPackages(): Promise<Package[]> {
  const rows = await sql`
    SELECT id, slug, name, duration_hours, duration_label,
           price, old_price, sale_badge, price_note,
           featured, ribbon, features, sort_order, published
    FROM packages
    WHERE published = true
    ORDER BY sort_order ASC
  `;
  return rows as Package[];
}

export async function getAllPackages(): Promise<Package[]> {
  const rows = await sql`
    SELECT id, slug, name, duration_hours, duration_label,
           price, old_price, sale_badge, price_note,
           featured, ribbon, features, sort_order, published
    FROM packages
    ORDER BY sort_order ASC
  `;
  return rows as Package[];
}

export async function getExtras(): Promise<Extra[]> {
  const rows = await sql`
    SELECT id, slug, name, price, sort_order, published
    FROM extras
    WHERE published = true
    ORDER BY sort_order ASC
  `;
  return rows as Extra[];
}

export async function getAllExtras(): Promise<Extra[]> {
  const rows = await sql`
    SELECT id, slug, name, price, sort_order, published
    FROM extras
    ORDER BY sort_order ASC
  `;
  return rows as Extra[];
}

export async function getReviews(): Promise<Review[]> {
  const rows = await sql`
    SELECT id, reviewer_name, reviewer_initial, avatar_variant,
           event_type, location, region, rating, text, sort_order
    FROM reviews
    WHERE published = true
    ORDER BY sort_order ASC
  `;
  return rows as Review[];
}

export async function getFaqItems(): Promise<FaqItem[]> {
  const rows = await sql`
    SELECT id, question, answer, sort_order
    FROM faq_items
    WHERE published = true
    ORDER BY sort_order ASC
  `;
  return rows as FaqItem[];
}

export async function getSettings(): Promise<SettingsMap> {
  const rows = (await sql`
    SELECT key, value FROM settings
  `) as Array<{ key: string; value: string | null }>;

  const map: SettingsMap = {};
  for (const row of rows) {
    if (row.value !== null) {
      map[row.key] = row.value;
    }
  }
  return map;
}

// =============================================================
// RESERVATION QUERIES
// =============================================================

export async function createReservation(input: ReservationInput): Promise<Reservation> {
  const rows = await sql`
    INSERT INTO reservations (
      customer_name, customer_phone, customer_email,
      event_date, event_time, event_location, event_type, event_purpose,
      package_id, package_name_snapshot, package_price_snapshot,
      extras_snapshot, frame_text, notes, status
    ) VALUES (
      ${input.customer_name}, ${input.customer_phone}, ${input.customer_email},
      ${input.event_date}, ${input.event_time}, ${input.event_location},
      ${input.event_type}, ${input.event_purpose || null},
      ${input.package_id || null}, ${input.package_name_snapshot},
      ${input.package_price_snapshot || null},
      ${JSON.stringify(input.extras_snapshot || [])}::jsonb,
      ${input.frame_text || null}, ${input.notes || null}, 'pending'
    )
    RETURNING *
  `;
  return rows[0] as Reservation;
}

export async function upsertContact(email: string, name: string, phone: string): Promise<void> {
  await sql`
    INSERT INTO contacts (email, name, phone, reservation_count)
    VALUES (${email}, ${name}, ${phone}, 1)
    ON CONFLICT (email) DO UPDATE
    SET reservation_count = contacts.reservation_count + 1,
        last_activity_at = NOW(),
        name = EXCLUDED.name,
        phone = EXCLUDED.phone
  `;
}

export async function getReservations(status?: string): Promise<Reservation[]> {
  if (status) {
    const rows = await sql`
      SELECT * FROM reservations
      WHERE status = ${status}
      ORDER BY created_at DESC
    `;
    return rows as Reservation[];
  }
  const rows = await sql`
    SELECT * FROM reservations
    ORDER BY created_at DESC
  `;
  return rows as Reservation[];
}

export async function getReservation(id: number): Promise<Reservation | null> {
  const rows = await sql`
    SELECT * FROM reservations WHERE id = ${id}
  `;
  return (rows[0] as Reservation) || null;
}

export async function updateReservationStatus(
  id: number,
  status: 'confirmed' | 'rejected' | 'completed' | 'cancelled',
  userId: number,
  rejectionReason?: string,
  internalNotes?: string
): Promise<Reservation> {
  const rows = await sql`
    UPDATE reservations
    SET status = ${status},
        handled_by_user_id = ${userId},
        handled_at = NOW(),
        rejection_reason = ${rejectionReason || null},
        internal_notes = COALESCE(${internalNotes || null}, internal_notes)
    WHERE id = ${id}
    RETURNING *
  `;
  return rows[0] as Reservation;
}

/** Permanently delete a reservation. Returns the deleted row so caller can
 * clean up related side-effects (e.g. Google Calendar events). */
export async function deleteReservation(id: number): Promise<Reservation | null> {
  const rows = await sql`DELETE FROM reservations WHERE id = ${id} RETURNING *`;
  return (rows[0] as Reservation) ?? null;
}

/** Gap-free sequential number of this reservation among all current rows,
 * ordered by created_at ASC. If row #42 is deleted, #43 becomes "2", etc.
 * Used ONLY for display — DB id stays immutable for URLs and audit trails. */
export async function getReservationDisplayNumber(id: number): Promise<number | null> {
  const rows = await sql`
    SELECT display_number FROM (
      SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS display_number
      FROM reservations
    ) t
    WHERE id = ${id}
  `;
  if (rows.length === 0) return null;
  return Number((rows[0] as { display_number: number | string }).display_number);
}

/** List reservations WITH their computed display_number column.
 * Admin list uses this so numbers show as 1, 2, 3… without gaps. */
export async function getReservationsWithDisplayNumber(
  status?: string
): Promise<Array<Reservation & { display_number: number }>> {
  const rows = status
    ? await sql`
        SELECT * FROM (
          SELECT r.*, ROW_NUMBER() OVER (ORDER BY r.created_at ASC, r.id ASC) AS display_number
          FROM reservations r
        ) t
        WHERE t.status = ${status}
        ORDER BY t.created_at DESC
      `
    : await sql`
        SELECT * FROM (
          SELECT r.*, ROW_NUMBER() OVER (ORDER BY r.created_at ASC, r.id ASC) AS display_number
          FROM reservations r
        ) t
        ORDER BY t.created_at DESC
      `;
  return (rows as unknown) as Array<Reservation & { display_number: number }>;
}

// =============================================================
// ADMIN: PACKAGES CRUD
// =============================================================

export interface PackageInput {
  slug: string;
  name: string;
  duration_hours: number;
  duration_label: string;
  price: number;
  old_price: number | null;
  sale_badge: string | null;
  price_note: string | null;
  featured: boolean;
  ribbon: string | null;
  features: Array<{ text: string }>;
  sort_order: number;
  published: boolean;
}

export async function getPackage(id: number): Promise<Package | null> {
  const rows = await sql`SELECT * FROM packages WHERE id = ${id}`;
  return (rows[0] as Package) || null;
}

async function _createPackage(input: PackageInput): Promise<Package> {
  const rows = await sql`
    INSERT INTO packages (
      slug, name, duration_hours, duration_label,
      price, old_price, sale_badge, price_note,
      featured, ribbon, features, sort_order, published
    ) VALUES (
      ${input.slug}, ${input.name}, ${input.duration_hours}, ${input.duration_label},
      ${input.price}, ${input.old_price}, ${input.sale_badge}, ${input.price_note},
      ${input.featured}, ${input.ribbon},
      ${JSON.stringify(input.features)}::jsonb,
      ${input.sort_order}, ${input.published}
    )
    RETURNING *
  `;
  return rows[0] as Package;
}

async function _updatePackage(id: number, input: PackageInput): Promise<Package> {
  const rows = await sql`
    UPDATE packages SET
      slug = ${input.slug},
      name = ${input.name},
      duration_hours = ${input.duration_hours},
      duration_label = ${input.duration_label},
      price = ${input.price},
      old_price = ${input.old_price},
      sale_badge = ${input.sale_badge},
      price_note = ${input.price_note},
      featured = ${input.featured},
      ribbon = ${input.ribbon},
      features = ${JSON.stringify(input.features)}::jsonb,
      sort_order = ${input.sort_order},
      published = ${input.published}
    WHERE id = ${id}
    RETURNING *
  `;
  return rows[0] as Package;
}

async function _deletePackage(id: number): Promise<void> {
  await sql`DELETE FROM packages WHERE id = ${id}`;
}

// =============================================================
// ADMIN: EXTRAS CRUD
// =============================================================

export interface ExtraInput {
  slug: string;
  name: string;
  price: number;
  sort_order: number;
  published: boolean;
}

async function _createExtra(input: ExtraInput): Promise<Extra> {
  const rows = await sql`
    INSERT INTO extras (slug, name, price, sort_order, published)
    VALUES (${input.slug}, ${input.name}, ${input.price}, ${input.sort_order}, ${input.published})
    RETURNING *
  `;
  return rows[0] as Extra;
}

async function _updateExtra(id: number, input: ExtraInput): Promise<Extra> {
  const rows = await sql`
    UPDATE extras SET
      slug = ${input.slug},
      name = ${input.name},
      price = ${input.price},
      sort_order = ${input.sort_order},
      published = ${input.published}
    WHERE id = ${id}
    RETURNING *
  `;
  return rows[0] as Extra;
}

async function _deleteExtra(id: number): Promise<void> {
  await sql`DELETE FROM extras WHERE id = ${id}`;
}

// =============================================================
// ADMIN: SETTINGS CRUD
// =============================================================

export async function getAllSettings(): Promise<Array<{ key: string; value: string | null; description: string | null }>> {
  const rows = await sql`
    SELECT key, value, description FROM settings ORDER BY key ASC
  `;
  return rows as Array<{ key: string; value: string | null; description: string | null }>;
}

async function _upsertSetting(key: string, value: string): Promise<void> {
  await sql`
    INSERT INTO settings (key, value)
    VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = ${value}, updated_at = NOW()
  `;
}

// =============================================================
// ADMIN: REVIEWS CRUD
// =============================================================

export interface ReviewInput {
  reviewer_name: string;
  reviewer_initial: string | null;
  avatar_variant: number;
  event_type: string;
  location: string;
  region: string | null;
  rating: number;
  text: string;
  sort_order: number;
  published: boolean;
}

export async function getAllReviews(): Promise<Review[]> {
  const rows = await sql`
    SELECT id, reviewer_name, reviewer_initial, avatar_variant,
           event_type, location, region, rating, text, sort_order, published,
           reviewer_email,
           COALESCE(submission_source, 'admin') AS submission_source,
           created_at
    FROM reviews
    ORDER BY
      -- Pending public submissions first (newest), then by sort_order
      CASE WHEN published = false AND submission_source = 'public' THEN 0 ELSE 1 END,
      CASE WHEN published = false AND submission_source = 'public' THEN created_at ELSE NULL END DESC,
      sort_order ASC
  ` as (Review & { published: boolean })[];
  return rows;
}

export async function countPendingPublicReviews(): Promise<number> {
  const rows = await sql`
    SELECT COUNT(*)::int AS c
    FROM reviews
    WHERE published = false AND submission_source = 'public'
  `;
  return (rows[0] as { c: number }).c;
}

/** Public form submission — forced published=false, submission_source='public'. */
export async function createPublicReview(input: PublicReviewInput): Promise<Review> {
  const initial = input.reviewer_name.trim().charAt(0).toUpperCase() || '?';
  // Pick an avatar variant deterministically from the name
  const avatar = ((input.reviewer_name.charCodeAt(0) || 65) % 5) + 1;

  const rows = await sql`
    INSERT INTO reviews (
      reviewer_name, reviewer_initial, avatar_variant,
      event_type, location, region,
      rating, text, sort_order, published,
      reviewer_email, submission_source
    ) VALUES (
      ${input.reviewer_name.trim()}, ${initial}, ${avatar},
      ${input.event_type.trim()}, ${input.location.trim()}, ${null},
      ${input.rating}, ${input.text.trim()}, ${999}, ${false},
      ${input.reviewer_email?.trim().toLowerCase() || null}, ${'public'}
    )
    RETURNING *
  `;
  return rows[0] as Review;
}

async function _createReview(input: ReviewInput): Promise<Review> {
  const rows = await sql`
    INSERT INTO reviews (
      reviewer_name, reviewer_initial, avatar_variant,
      event_type, location, region, rating, text, sort_order, published
    ) VALUES (
      ${input.reviewer_name}, ${input.reviewer_initial}, ${input.avatar_variant},
      ${input.event_type}, ${input.location}, ${input.region},
      ${input.rating}, ${input.text}, ${input.sort_order}, ${input.published}
    )
    RETURNING *
  `;
  return rows[0] as Review;
}

async function _updateReview(id: number, input: ReviewInput): Promise<Review> {
  const rows = await sql`
    UPDATE reviews SET
      reviewer_name = ${input.reviewer_name},
      reviewer_initial = ${input.reviewer_initial},
      avatar_variant = ${input.avatar_variant},
      event_type = ${input.event_type},
      location = ${input.location},
      region = ${input.region},
      rating = ${input.rating},
      text = ${input.text},
      sort_order = ${input.sort_order},
      published = ${input.published}
    WHERE id = ${id}
    RETURNING *
  `;
  return rows[0] as Review;
}

async function _deleteReview(id: number): Promise<void> {
  await sql`DELETE FROM reviews WHERE id = ${id}`;
}

// =============================================================
// ADMIN: FAQ CRUD
// =============================================================

export interface FaqInput {
  question: string;
  answer: string;
  sort_order: number;
  published: boolean;
}

export async function getAllFaqItems(): Promise<FaqItem[]> {
  const rows = await sql`
    SELECT id, question, answer, sort_order, published
    FROM faq_items
    ORDER BY sort_order ASC
  `;
  return rows as FaqItem[];
}

async function _createFaqItem(input: FaqInput): Promise<FaqItem> {
  const rows = await sql`
    INSERT INTO faq_items (question, answer, sort_order, published)
    VALUES (${input.question}, ${input.answer}, ${input.sort_order}, ${input.published})
    RETURNING *
  `;
  return rows[0] as FaqItem;
}

async function _updateFaqItem(id: number, input: FaqInput): Promise<FaqItem> {
  const rows = await sql`
    UPDATE faq_items SET
      question = ${input.question},
      answer = ${input.answer},
      sort_order = ${input.sort_order},
      published = ${input.published}
    WHERE id = ${id}
    RETURNING *
  `;
  return rows[0] as FaqItem;
}

async function _deleteFaqItem(id: number): Promise<void> {
  await sql`DELETE FROM faq_items WHERE id = ${id}`;
}

// =============================================================
// GALLERIES
// =============================================================
export interface GalleryPhoto {
  id: number;
  gallery_id: number;
  photo_url: string;
  blob_pathname: string | null;
  alt_text: string | null;
  width: number | null;
  height: number | null;
  sort_order: number;
}

export interface Gallery {
  id: number;
  slug: string;
  title: string;
  event_type: string | null;
  event_date: string | null;
  description: string | null;
  cover_photo_url: string | null;
  published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface GalleryWithPhotos extends Gallery {
  photos: GalleryPhoto[];
}

export interface GalleryInput {
  slug: string;
  title: string;
  event_type?: string | null;
  event_date?: string | null;
  description?: string | null;
  cover_photo_url?: string | null;
  published: boolean;
  sort_order: number;
}

/** Public: only published + at least one photo */
export async function getPublicGalleries(): Promise<Gallery[]> {
  const rows = await sql`
    SELECT g.id, g.slug, g.title, g.event_type,
           TO_CHAR(g.event_date, 'YYYY-MM-DD') AS event_date,
           g.description,
           g.cover_photo_url, g.published, g.sort_order, g.created_at, g.updated_at
    FROM galleries g
    WHERE g.published = true
      AND EXISTS (SELECT 1 FROM gallery_photos p WHERE p.gallery_id = g.id)
    ORDER BY g.sort_order ASC, g.event_date DESC NULLS LAST, g.id DESC
  `;
  return rows as Gallery[];
}

export async function getPublicGalleryBySlug(slug: string): Promise<GalleryWithPhotos | null> {
  const rows = await sql`
    SELECT id, slug, title, event_type,
           TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
           description,
           cover_photo_url, published, sort_order, created_at, updated_at
    FROM galleries
    WHERE slug = ${slug} AND published = true
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  const gallery = rows[0] as Gallery;
  const photos = await sql`
    SELECT id, gallery_id, photo_url, blob_pathname, alt_text, width, height, sort_order
    FROM gallery_photos
    WHERE gallery_id = ${gallery.id}
    ORDER BY sort_order ASC, id ASC
  `;
  return { ...gallery, photos: photos as GalleryPhoto[] };
}

/** Public: all published galleries with their photos in 2 queries (namesto N+1). */
export async function getPublicGalleriesWithPhotos(): Promise<GalleryWithPhotos[]> {
  const galleries = await getPublicGalleries();
  if (galleries.length === 0) return [];
  const ids = galleries.map((g) => g.id);
  const photos = (await sql`
    SELECT id, gallery_id, photo_url, blob_pathname, alt_text, width, height, sort_order
    FROM gallery_photos
    WHERE gallery_id = ANY(${ids})
    ORDER BY sort_order ASC, id ASC
  `) as GalleryPhoto[];
  return galleries.map((g) => ({
    ...g,
    photos: photos.filter((p) => p.gallery_id === g.id),
  }));
}

/** Admin: all galleries */
export async function getAllGalleries(): Promise<Gallery[]> {
  const rows = await sql`
    SELECT id, slug, title, event_type,
           TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
           description,
           cover_photo_url, published, sort_order, created_at, updated_at
    FROM galleries
    ORDER BY sort_order ASC, event_date DESC NULLS LAST, id DESC
  `;
  return rows as Gallery[];
}

export async function getGalleryById(id: number): Promise<GalleryWithPhotos | null> {
  const rows = await sql`
    SELECT id, slug, title, event_type,
           TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
           description,
           cover_photo_url, published, sort_order, created_at, updated_at
    FROM galleries WHERE id = ${id} LIMIT 1
  `;
  if (rows.length === 0) return null;
  const gallery = rows[0] as Gallery;
  const photos = await sql`
    SELECT id, gallery_id, photo_url, blob_pathname, alt_text, width, height, sort_order
    FROM gallery_photos
    WHERE gallery_id = ${gallery.id}
    ORDER BY sort_order ASC, id ASC
  `;
  return { ...gallery, photos: photos as GalleryPhoto[] };
}

async function _createGallery(input: GalleryInput): Promise<Gallery> {
  await sql`
    INSERT INTO galleries
      (slug, title, event_type, event_date, description, cover_photo_url, published, sort_order)
    VALUES
      (${input.slug}, ${input.title}, ${input.event_type ?? null},
       ${input.event_date ?? null}, ${input.description ?? null},
       ${input.cover_photo_url ?? null}, ${input.published}, ${input.sort_order})
  `;
  const rows = await sql`
    SELECT id, slug, title, event_type,
           TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
           description, cover_photo_url, published, sort_order, created_at, updated_at
    FROM galleries WHERE slug = ${input.slug} LIMIT 1
  `;
  return rows[0] as Gallery;
}

async function _updateGallery(id: number, input: GalleryInput): Promise<Gallery> {
  await sql`
    UPDATE galleries SET
      slug = ${input.slug},
      title = ${input.title},
      event_type = ${input.event_type ?? null},
      event_date = ${input.event_date ?? null},
      description = ${input.description ?? null},
      cover_photo_url = ${input.cover_photo_url ?? null},
      published = ${input.published},
      sort_order = ${input.sort_order}
    WHERE id = ${id}
  `;
  const rows = await sql`
    SELECT id, slug, title, event_type,
           TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
           description, cover_photo_url, published, sort_order, created_at, updated_at
    FROM galleries WHERE id = ${id} LIMIT 1
  `;
  return rows[0] as Gallery;
}

async function _deleteGallery(id: number): Promise<GalleryPhoto[]> {
  // Return photos so caller can also delete blobs
  const photos = await sql`
    SELECT id, gallery_id, photo_url, blob_pathname, alt_text, width, height, sort_order
    FROM gallery_photos WHERE gallery_id = ${id}
  `;
  await sql`DELETE FROM galleries WHERE id = ${id}`;
  return photos as GalleryPhoto[];
}

export async function countGalleryPhotos(galleryId: number): Promise<number> {
  const rows = await sql`SELECT COUNT(*)::int AS c FROM gallery_photos WHERE gallery_id = ${galleryId}`;
  return (rows[0] as { c: number }).c;
}

async function _addGalleryPhoto(input: {
  gallery_id: number;
  photo_url: string;
  blob_pathname?: string | null;
  alt_text?: string | null;
  width?: number | null;
  height?: number | null;
}): Promise<GalleryPhoto> {
  // sort_order = current max + 1
  const maxRow = await sql`
    SELECT COALESCE(MAX(sort_order), 0) AS m FROM gallery_photos WHERE gallery_id = ${input.gallery_id}
  `;
  const nextOrder = ((maxRow[0] as { m: number }).m ?? 0) + 1;

  const rows = await sql`
    INSERT INTO gallery_photos
      (gallery_id, photo_url, blob_pathname, alt_text, width, height, sort_order)
    VALUES
      (${input.gallery_id}, ${input.photo_url}, ${input.blob_pathname ?? null},
       ${input.alt_text ?? null}, ${input.width ?? null}, ${input.height ?? null},
       ${nextOrder})
    RETURNING *
  `;
  const photo = rows[0] as GalleryPhoto;

  // If gallery has no cover yet, use this photo as cover
  await sql`
    UPDATE galleries
    SET cover_photo_url = ${photo.photo_url}
    WHERE id = ${input.gallery_id} AND (cover_photo_url IS NULL OR cover_photo_url = '')
  `;

  return photo;
}

export async function getGalleryPhotoById(id: number): Promise<GalleryPhoto | null> {
  const rows = await sql`
    SELECT id, gallery_id, photo_url, blob_pathname, alt_text, width, height, sort_order
    FROM gallery_photos WHERE id = ${id} LIMIT 1
  `;
  return (rows[0] as GalleryPhoto) ?? null;
}

async function _deleteGalleryPhoto(id: number): Promise<GalleryPhoto | null> {
  const photo = await getGalleryPhotoById(id);
  if (!photo) return null;
  await sql`DELETE FROM gallery_photos WHERE id = ${id}`;
  // If this photo was the cover, replace with first remaining
  await sql`
    UPDATE galleries
    SET cover_photo_url = (
      SELECT photo_url FROM gallery_photos
      WHERE gallery_id = ${photo.gallery_id}
      ORDER BY sort_order ASC, id ASC LIMIT 1
    )
    WHERE id = ${photo.gallery_id} AND cover_photo_url = ${photo.photo_url}
  `;
  return photo;
}

async function _setGalleryCover(galleryId: number, photoUrl: string): Promise<void> {
  await sql`UPDATE galleries SET cover_photo_url = ${photoUrl} WHERE id = ${galleryId}`;
}

async function _reorderGalleryPhotos(orderedIds: number[]): Promise<void> {
  for (let i = 0; i < orderedIds.length; i++) {
    await sql`UPDATE gallery_photos SET sort_order = ${i + 1} WHERE id = ${orderedIds[i]}`;
  }
}

// =============================================================
// HERO CAROUSEL
// =============================================================

export interface HeroMediaItem {
  id: number;
  media_type: 'image' | 'video';
  media_url: string;
  blob_pathname: string | null;
  caption: string | null;
  sort_order: number;
  published: boolean;
  created_at: string;
}

export async function getPublicHeroMedia(): Promise<HeroMediaItem[]> {
  const rows = await sql`
    SELECT id, media_type, media_url, blob_pathname, caption,
           sort_order, published, created_at
    FROM hero_media
    WHERE published = true
    ORDER BY sort_order ASC, id ASC
    LIMIT 8
  `;
  return rows as HeroMediaItem[];
}

export async function getAllHeroMedia(): Promise<HeroMediaItem[]> {
  const rows = await sql`
    SELECT id, media_type, media_url, blob_pathname, caption,
           sort_order, published, created_at
    FROM hero_media
    ORDER BY sort_order ASC, id ASC
  `;
  return rows as HeroMediaItem[];
}

export async function countHeroMedia(): Promise<number> {
  const rows = await sql`SELECT COUNT(*)::int AS c FROM hero_media`;
  return (rows[0] as { c: number }).c;
}

async function _addHeroMedia(input: {
  media_type: 'image' | 'video';
  media_url: string;
  blob_pathname?: string | null;
  caption?: string | null;
}): Promise<HeroMediaItem> {
  const maxRow = await sql`SELECT COALESCE(MAX(sort_order), 0) AS m FROM hero_media`;
  const nextOrder = ((maxRow[0] as { m: number }).m ?? 0) + 1;
  const rows = await sql`
    INSERT INTO hero_media (media_type, media_url, blob_pathname, caption, sort_order, published)
    VALUES (
      ${input.media_type}, ${input.media_url},
      ${input.blob_pathname ?? null}, ${input.caption ?? null},
      ${nextOrder}, ${true}
    )
    RETURNING *
  `;
  return rows[0] as HeroMediaItem;
}

export async function getHeroMediaById(id: number): Promise<HeroMediaItem | null> {
  const rows = await sql`
    SELECT id, media_type, media_url, blob_pathname, caption,
           sort_order, published, created_at
    FROM hero_media WHERE id = ${id} LIMIT 1
  `;
  return (rows[0] as HeroMediaItem) ?? null;
}

async function _deleteHeroMedia(id: number): Promise<HeroMediaItem | null> {
  const existing = await getHeroMediaById(id);
  if (!existing) return null;
  await sql`DELETE FROM hero_media WHERE id = ${id}`;
  return existing;
}

async function _setHeroMediaOrder(orderedIds: number[]): Promise<void> {
  for (let i = 0; i < orderedIds.length; i++) {
    await sql`UPDATE hero_media SET sort_order = ${i + 1} WHERE id = ${orderedIds[i]}`;
  }
}


// ---------------------------------------------------------------------------
// Cache invalidation
// Javne strani so statično predpomnjene (ISR) zaradi hitrosti. Vsaka sprememba
// vsebine v CMS-ju takoj osveži predpomnilnik, zato so spremembe vidne takoj.
// ---------------------------------------------------------------------------
export function revalidatePublic(): void {
  try {
    revalidatePath('/', 'layout');
  } catch (e) {
    console.warn('revalidatePublic skipped:', e);
  }
}

function withRevalidate<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => {
    const result = await fn(...args);
    revalidatePublic();
    return result;
  };
}

export const createPackage = withRevalidate(_createPackage);
export const updatePackage = withRevalidate(_updatePackage);
export const deletePackage = withRevalidate(_deletePackage);
export const createExtra = withRevalidate(_createExtra);
export const updateExtra = withRevalidate(_updateExtra);
export const deleteExtra = withRevalidate(_deleteExtra);
export const upsertSetting = withRevalidate(_upsertSetting);
export const createReview = withRevalidate(_createReview);
export const updateReview = withRevalidate(_updateReview);
export const deleteReview = withRevalidate(_deleteReview);
export const createFaqItem = withRevalidate(_createFaqItem);
export const updateFaqItem = withRevalidate(_updateFaqItem);
export const deleteFaqItem = withRevalidate(_deleteFaqItem);
export const createGallery = withRevalidate(_createGallery);
export const updateGallery = withRevalidate(_updateGallery);
export const deleteGallery = withRevalidate(_deleteGallery);
export const addGalleryPhoto = withRevalidate(_addGalleryPhoto);
export const deleteGalleryPhoto = withRevalidate(_deleteGalleryPhoto);
export const setGalleryCover = withRevalidate(_setGalleryCover);
export const reorderGalleryPhotos = withRevalidate(_reorderGalleryPhotos);
export const addHeroMedia = withRevalidate(_addHeroMedia);
export const deleteHeroMedia = withRevalidate(_deleteHeroMedia);
export const setHeroMediaOrder = withRevalidate(_setHeroMediaOrder);
