import type { CatalogId } from '../shared/types';

export const HERO_CELEBRATION_IMAGE =
  '/src/assets/images/hero_uganda_celebration_opt.jpg';
export const HERO_CELEBRATION_WEBP =
  '/src/assets/images/hero_uganda_celebration_opt.webp';
export const HERO_CELEBRATION_MOBILE_WEBP =
  '/src/assets/images/hero_uganda_celebration_mobile.webp';

export const CATALOG_IMAGES: Record<CatalogId, string> = {
  food: '/src/assets/images/catalog_food_catering_1796201835987.jpg',
  bakery: '/src/assets/images/catalog_bakery_cakes_1796201836287.jpg',
  decor: '/src/assets/images/catalog_decor_stage_1796201837682.jpg',
  drinks: '/src/assets/images/catalog_drinks_wholesale_1796201837658.jpg',
  venues: '/src/assets/images/catalog_venues_garden_1796285246685.jpg',
  music: '/src/assets/images/catalog_music_sound_1796285248218.jpg',
  planners: '/src/assets/images/catalog_planners_coord_1796285248356.jpg',
  photo: '/src/assets/images/catalog_photo_video_1796285248012.jpg',
  rentals: '/src/assets/images/catalog_rentals_tents_1796285249187.jpg',
};

export interface SampleCatalogPhoto {
  id: string;
  imageUrl: string;
  caption: string;
  alt?: string;
  isSample: true;
}

export const CATALOG_SAMPLE_GALLERIES: Record<CatalogId, SampleCatalogPhoto[]> = {
  food: [
    {
      id: 'sample-food-1',
      imageUrl: '/src/assets/images/catalog_food_catering_1796201835987.jpg',
      caption: 'Traditional Ugandan buffet setup — Luwombo, steamed Matooke & grilled meats (Kampala)',
      alt: 'Traditional Ugandan buffet setup with Luwombo, steamed Matooke, and grilled meats in Kampala',
      isSample: true,
    },
    {
      id: 'attached-food-1',
      imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-03_at_1.59.46_PM__1__fc479cb4.jpeg',
      caption: 'Buffet chafing dish line with spiced jollof rice and grilled meats ready for event service',
      alt: 'Long row of stainless steel buffet chafing dishes filled with spiced jollof rice, pasta, and grilled meats',
      isSample: true,
    },
    {
      id: 'attached-food-2',
      imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-03_at_1.59.50_PM__1__5e190b82.jpeg',
      caption: 'Catering team plating seasoned jollof rice from stainless steel chafing warmers',
      alt: 'Uniformed catering service team plating seasoned rice dishes from chafing warmers at an outdoor celebration',
      isSample: true,
    },
    {
      id: 'sample-food-2',
      imageUrl: '/src/assets/images/catalog_rentals_tents_1796285249187.jpg',
      caption: 'Chafing dish service line prepared for a 250-guest graduation celebration',
      alt: 'Chafing dish service line prepared for a 250-guest graduation celebration',
      isSample: true,
    },
  ],
  bakery: [
    {
      id: 'sample-bakery-1',
      imageUrl: '/src/assets/images/catalog_bakery_cakes_1796201836287.jpg',
      caption: 'Custom multi-tier wedding and Kwanjula centerpiece cake with fresh botanical accents',
      alt: 'Custom multi-tier wedding and Kwanjula centerpiece cake with fresh botanical accents',
      isSample: true,
    },
    {
      id: 'attached-bakery-1',
      imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-03_at_1.59.17_PM_453cdbad.jpeg',
      caption: 'Ribbed chocolate-drip celebration cake with piped buttercream and metallic accents',
      alt: 'Tall ribbed celebration cake finished with dark chocolate drip, piped buttercream, chocolate pieces, and gold sphere accents',
      isSample: true,
    },
    {
      id: 'sample-bakery-2',
      imageUrl: '/src/assets/images/catalog_planners_coord_1796285248356.jpg',
      caption: 'Evening reception sweetheart hall ready for cake cutting in Kampala',
      alt: 'Evening reception sweetheart hall ready for cake cutting in Kampala',
      isSample: true,
    },
  ],
  decor: [
    {
      id: 'sample-decor-1',
      imageUrl: '/src/assets/images/catalog_decor_stage_1796201837682.jpg',
      caption: 'Kwanjula Stage & Platform (Kac) with navy, cream, and warm orange floral styling',
      alt: 'Kwanjula Stage and Platform with navy, cream, and warm orange floral styling',
      isSample: true,
    },
    {
      id: 'attached-decor-1',
      imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-03_at_1.57.37_PM__1__622c280c.jpeg',
      caption: 'Styled reception tables under a draped tent with burnt-orange napkins, floral runners, and cross-back chairs',
      alt: 'Styled reception dining tables under a white canopy with burnt-orange napkins, gold charger plates, floral runners, and white cross-back chairs',
      isSample: true,
    },
    {
      id: 'sample-decor-2',
      imageUrl: '/src/assets/images/catalog_planners_coord_1796285248356.jpg',
      caption: 'Floral table centerpieces, ambient fairy lighting, and white drapery',
      alt: 'Floral table centerpieces, ambient fairy lighting, and white drapery',
      isSample: true,
    },
  ],
  drinks: [
    {
      id: 'sample-drinks-1',
      imageUrl: '/src/assets/images/catalog_drinks_wholesale_1796201837658.jpg',
      caption: 'Chilled wholesale beverage crates, bottled water, and iced event service',
      alt: 'Chilled wholesale beverage crates, bottled water, and iced event service',
      isSample: true,
    },
    {
      id: 'attached-drinks-1',
      imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-03_at_1.59.36_PM_c62a5c47.jpeg',
      caption: 'Chilled glass beverage dispensers filled with citrus, pineapple, berry, and spiced fruit infusions',
      alt: 'Six tiered glass beverage dispensers filled with citrus, lime, pineapple, berry, and spiced fruit infusions',
      isSample: true,
    },
    {
      id: 'sample-drinks-2',
      imageUrl: '/src/assets/images/hero_uganda_celebration_1796201835236.jpg',
      caption: 'Full outdoor garden reception table glassware and beverage coordination',
      alt: 'Full outdoor garden reception table glassware and beverage coordination',
      isSample: true,
    },
  ],
  venues: [
    {
      id: 'sample-venues-1',
      imageUrl: '/src/assets/images/catalog_venues_garden_1796285246685.jpg',
      caption: 'Lakeside garden pavilion in Entebbe for weddings and Kwanjula ceremonies',
      alt: 'Lakeside garden pavilion in Entebbe for weddings and Kwanjula ceremonies',
      isSample: true,
    },
    {
      id: 'attached-venues-1',
      imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-03_at_1.59.41_PM__1__baf105af.jpeg',
      caption: 'Indoor reception hall with tall arched windows, navy and white drapery, floral arch, and banquet seating',
      alt: 'Indoor banquet hall with tall arched windows, navy and white drapery, chandeliers, floral ceremony arch, and seated round guest tables',
      isSample: true,
    },
    {
      id: 'sample-venues-2',
      imageUrl: '/src/assets/images/hero_uganda_celebration_1796201835236.jpg',
      caption: 'Manicured garden ceremony grounds with open-air reception canopy',
      alt: 'Manicured garden ceremony grounds with open-air reception canopy',
      isSample: true,
    },
  ],
  music: [
    {
      id: 'sample-music-1',
      imageUrl: '/src/assets/images/catalog_music_sound_1796285248218.jpg',
      caption: 'Line-array PA sound system, DJ booth & warm festoon lighting at a Kampala reception',
      alt: 'Line-array PA sound system, DJ booth, and warm festoon lighting at a Kampala reception',
      isSample: true,
    },
    {
      id: 'attached-music-1',
      imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-03_at_1.57.37_PM_353d2d47.jpeg',
      caption: 'Outdoor event DJ booth with Pioneer mixer console, wireless microphones, and PA speaker array',
      alt: 'Event DJ booth under a draped outdoor marquee equipped with a Pioneer controller, laptop console, wireless microphones, and PA speaker array',
      isSample: true,
    },
    {
      id: 'sample-music-2',
      imageUrl: '/src/assets/images/hero_uganda_celebration_1796201835236.jpg',
      caption: 'Acoustic & PA audio coverage across large outdoor garden seating',
      alt: 'Acoustic and PA audio coverage across large outdoor garden seating',
      isSample: true,
    },
  ],
  planners: [
    {
      id: 'sample-planners-1',
      imageUrl: '/src/assets/images/catalog_planners_coord_1796285248356.jpg',
      caption: 'End-to-end reception floor styling and vendor timeline execution in Kampala',
      isSample: true,
    },
    {
      id: 'sample-planners-2',
      imageUrl: '/src/assets/images/catalog_venues_garden_1796285246685.jpg',
      caption: 'Coordinated arrival protocol and garden ceremony layout in Entebbe',
      isSample: true,
    },
  ],
  photo: [
    {
      id: 'sample-photo-1',
      imageUrl: '/src/assets/images/catalog_photo_video_1796285248012.jpg',
      caption: 'On-location cinema video and photography coverage for a traditional celebration',
      isSample: true,
    },
    {
      id: 'sample-photo-2',
      imageUrl: '/src/assets/images/catalog_decor_stage_1796201837682.jpg',
      caption: 'Golden-hour ceremony portrait & stage architecture capture',
      isSample: true,
    },
  ],
  rentals: [
    {
      id: 'sample-rentals-1',
      imageUrl: '/src/assets/images/catalog_rentals_tents_1796285249187.jpg',
      caption: 'Clear-span white dome marquee, gold Chiavari chairs & buffet chafing gear',
      isSample: true,
    },
    {
      id: 'sample-rentals-2',
      imageUrl: '/src/assets/images/catalog_venues_garden_1796285246685.jpg',
      caption: 'Weatherproof lakeside reception marquee with wooden flooring',
      isSample: true,
    },
  ],
};
