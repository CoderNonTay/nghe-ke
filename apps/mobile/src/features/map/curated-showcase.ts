import type { StoryPreview } from "../story/useReaderPrefs";
import type { MapCategoryFilter, MapPin } from "./useMapFilters";

export interface CuratedShowcaseStory {
  readonly pin: MapPin;
  readonly preview: StoryPreview;
}

export const CURATED_SHOWCASE_STORIES: readonly CuratedShowcaseStory[] = [
  {
    pin: {
      id: "showcase-hanoi-o-quan-chuong",
      slug: "suong-dem-o-quan-chuong",
      title: "Tiếng mõ tuần đêm qua cửa Ô Quan Chưởng",
      category: "CULTURE_HISTORY",
      origin_declaration: "REAL_HISTORICAL",
      location_type: "PUBLIC_LANDMARK",
      lat: 21.0365,
      lng: 105.8529,
      unlock_radius_m: 100,
      place_label: "Cửa Ô Quan Chưởng",
      ward_display_name: "Phường Hoàn Kiếm",
      province_code: "01",
      unlock_state: "LOCKED",
    },
    preview: {
      id: "showcase-hanoi-o-quan-chuong",
      slug: "suong-dem-o-quan-chuong",
      title: "Tiếng mõ tuần đêm qua cửa Ô Quan Chưởng",
      category: "CULTURE_HISTORY",
      origin_declaration: "REAL_HISTORICAL",
      location_type: "PUBLIC_LANDMARK",
      lat: 21.0365,
      lng: 105.8529,
      unlock_radius_m: 100,
      province_code: "01",
      province_name: "Hà Nội",
      ward_display_name: "Phường Hoàn Kiếm",
      place_label: "Cửa Ô Quan Chưởng",
      hook_preview:
        "Canh ba sương sông Hồng trùm xuống vòm gạch cổ, người gác cửa ô vẫn nghe văng vẳng tiếng guốc gỗ gõ nhịp trên phiến đá xanh mòn vẹt. Người già phố Hàng Chiếu kể rằng cứ vào đêm cuối thu gió bấc nổi lên, ngọn đèn dầu trong hốc tường phía Đông lại tự hắt bóng một vị tuần canh áo chàm cầm lồng đèn giấy dầu đứng lặng lẽ trông ra bến sông xưa…",
      word_count: 540,
      reading_time_sec: 165,
      cover_image_url: null,
      author: {
        id: "author-thang-long",
        username: "nguoi_ke_thang_long",
        display_name: "Trần Gia Bảo",
        avatar_url: null,
        is_system_account: false,
        is_founding_creator: true,
        is_deleted: false,
      },
      reaction_count: 42,
      comment_count: 11,
      published_at: "2026-11-18T19:30:00.000Z",
      viewer: {
        unlock_state: "LOCKED",
        unlock_method: null,
        stamp_label: null,
        my_reaction: null,
        bookmarked: false,
      },
      unlock_options: {
        dom_lua_price: 20,
      },
    },
  },
  {
    pin: {
      id: "showcase-hue-truong-tien",
      slug: "anh-den-cau-truong-tien-dem-mua",
      title: "Chuyện người chèo đò đêm dưới chân cầu Trường Tiền",
      category: "LEGEND_MYSTERY",
      origin_declaration: "ORAL_FOLKLORE",
      location_type: "FUZZY_ZONE",
      lat: 16.469,
      lng: 107.5892,
      unlock_radius_m: 300,
      place_label: "Bến sông Hương · Cầu Trường Tiền",
      ward_display_name: "Phường Phú Hội",
      province_code: "46",
      unlock_state: "LOCKED",
    },
    preview: {
      id: "showcase-hue-truong-tien",
      slug: "anh-den-cau-truong-tien-dem-mua",
      title: "Chuyện người chèo đò đêm dưới chân cầu Trường Tiền",
      category: "LEGEND_MYSTERY",
      origin_declaration: "ORAL_FOLKLORE",
      location_type: "FUZZY_ZONE",
      lat: 16.469,
      lng: 107.5892,
      unlock_radius_m: 300,
      province_code: "46",
      province_name: "Huế",
      ward_display_name: "Phường Phú Hội",
      place_label: "Bến sông Hương · Cầu Trường Tiền",
      hook_preview:
        "Mưa Huế dầm dề suốt từ chiều tà khiến mặt sông Hương đen kịt như tấm sơn mài mới đánh vecni. Dưới nhịp cầu sắt sáu vài mười hai nhịp, ánh đèn măng-sông trên mũi chiếc đò ngang hắt một quầng vàng đục xuống dòng nước lững lờ. Khách qua sông đêm ấy chỉ thấy người lái đò đội nón lá sụp mặt, giọng hò ngân rất khẽ nhưng câu chữ lại nhắc đúng tên một người đã khuất nửa thế kỷ trước…",
      word_count: 610,
      reading_time_sec: 185,
      cover_image_url: null,
      author: {
        id: "author-song-huong",
        username: "song_huong_dem",
        display_name: "Tôn Nữ Minh Khuê",
        avatar_url: null,
        is_system_account: false,
        is_founding_creator: true,
        is_deleted: false,
      },
      reaction_count: 58,
      comment_count: 14,
      published_at: "2026-11-20T20:15:00.000Z",
      viewer: {
        unlock_state: "LOCKED",
        unlock_method: null,
        stamp_label: null,
        my_reaction: null,
        bookmarked: false,
      },
      unlock_options: {
        dom_lua_price: 20,
      },
    },
  },
  {
    pin: {
      id: "showcase-saigon-cau-mong",
      slug: "ben-song-cau-mong-sai-gon",
      title: "Chuyến tàu cuối và tiếng còi hơi bên Cầu Mống",
      category: "STREET_LIFE",
      origin_declaration: "INSPIRED_FICTION",
      location_type: "FUZZY_ZONE",
      lat: 10.7681,
      lng: 106.7038,
      unlock_radius_m: 300,
      place_label: "Khu vực Cầu Mống · Bến Chương Dương",
      ward_display_name: "Phường Bến Nghé",
      province_code: "79",
      unlock_state: "LOCKED",
    },
    preview: {
      id: "showcase-saigon-cau-mong",
      slug: "ben-song-cau-mong-sai-gon",
      title: "Chuyến tàu cuối và tiếng còi hơi bên Cầu Mống",
      category: "STREET_LIFE",
      origin_declaration: "INSPIRED_FICTION",
      location_type: "FUZZY_ZONE",
      lat: 10.7681,
      lng: 106.7038,
      unlock_radius_m: 300,
      province_code: "79",
      province_name: "Hồ Chí Minh",
      ward_display_name: "Phường Bến Nghé",
      place_label: "Khu vực Cầu Mống · Bến Chương Dương",
      hook_preview:
        "Hơn mười một giờ đêm, gió từ rạch Bến Nghé thổi qua lan can thép sơn xanh của Cầu Mống mang theo mùi phù sa mặn nồng. Những người bán cà phê bệt thường kể cho nhau nghe về tiếng còi tàu hơi nước vang lên đúng mười hai giờ kém năm mỗi đêm rằm, dù bến cảng xưa đã dời đi từ rất lâu rồi…",
      word_count: 480,
      reading_time_sec: 145,
      cover_image_url: null,
      author: {
        id: "author-ben-nghe",
        username: "sai_gon_ky_uc",
        display_name: "Nguyễn Hoàng Nam",
        avatar_url: null,
        is_system_account: false,
        is_founding_creator: false,
        is_deleted: false,
      },
      reaction_count: 37,
      comment_count: 9,
      published_at: "2026-11-22T21:00:00.000Z",
      viewer: {
        unlock_state: "LOCKED",
        unlock_method: null,
        stamp_label: null,
        my_reaction: null,
        bookmarked: false,
      },
      unlock_options: {
        dom_lua_price: 20,
      },
    },
  },
  {
    pin: {
      id: "showcase-biendong-hai-dang",
      slug: "ngon-hai-dang-bien-dong-hoang-sa",
      title: "Nhật ký người gác hải đăng giữa sóng Biển Đông",
      category: "CULTURE_HISTORY",
      origin_declaration: "REAL_HISTORICAL",
      location_type: "PUBLIC_LANDMARK",
      lat: 16.5333,
      lng: 111.6167,
      unlock_radius_m: 300,
      place_label: "Quần đảo Hoàng Sa (Việt Nam)",
      ward_display_name: "Đặc khu Hoàng Sa",
      province_code: "48",
      unlock_state: "LOCKED",
    },
    preview: {
      id: "showcase-biendong-hai-dang",
      slug: "ngon-hai-dang-bien-dong-hoang-sa",
      title: "Nhật ký người gác hải đăng giữa sóng Biển Đông",
      category: "CULTURE_HISTORY",
      origin_declaration: "REAL_HISTORICAL",
      location_type: "PUBLIC_LANDMARK",
      lat: 16.5333,
      lng: 111.6167,
      unlock_radius_m: 300,
      province_code: "48",
      province_name: "Đà Nẵng",
      ward_display_name: "Đặc khu Hoàng Sa",
      place_label: "Quần đảo Hoàng Sa (Việt Nam)",
      hook_preview:
        "Giữa mùa gió chướng thổi rát mặt biển Đông, ánh đèn xoay từ đỉnh tháp hải đăng quét qua từng con sóng bạc đầu như giữ nhịp thở cho những con tàu cá Lý Sơn tìm đường về. Trong cuốn sổ tay ố muối biển, người giữ đèn ghi lại từng cột mốc chủ quyền, từng tên bãi cạn và cả những lá thư viết vội gửi về đất liền trước mùa bão…",
      word_count: 590,
      reading_time_sec: 175,
      cover_image_url: null,
      author: {
        id: "author-bien-dong",
        username: "hai_trinh_ly_son",
        display_name: "Lê Minh Triết",
        avatar_url: null,
        is_system_account: false,
        is_founding_creator: true,
        is_deleted: false,
      },
      reaction_count: 74,
      comment_count: 19,
      published_at: "2026-11-23T18:45:00.000Z",
      viewer: {
        unlock_state: "LOCKED",
        unlock_method: null,
        stamp_label: null,
        my_reaction: null,
        bookmarked: false,
      },
      unlock_options: {
        dom_lua_price: 20,
      },
    },
  },
];

export function filterShowcaseStories(category: MapCategoryFilter): readonly CuratedShowcaseStory[] {
  if (category === "ALL") return CURATED_SHOWCASE_STORIES;
  const filtered = CURATED_SHOWCASE_STORIES.filter((item) => item.pin.category === category);
  return filtered.length > 0 ? filtered : CURATED_SHOWCASE_STORIES;
}

/**
 * Chuyển mã truyện mẫu nội bộ (`showcase-*`) sang `slug` công khai để màn hình `/story/[id]`
 * gọi đúng API `/stories/:slug/preview` thay vì gửi ID giả.
 */
export function resolveShowcaseStoryTarget(
  story: Pick<StoryPreview, "id" | "slug">,
): string {
  return story.id.startsWith("showcase-") ? story.slug : story.id;
}

/** Trả về đoạn mở đầu ngắn cho thẻ biên tập trên khay bản đồ (không dùng ảnh minh họa AI). */
export function findCuratedHookForPin(
  pin: Pick<MapPin, "id" | "slug">,
): string | null {
  const matched = CURATED_SHOWCASE_STORIES.find(
    (item) => item.pin.id === pin.id || item.pin.slug === pin.slug,
  );
  return matched !== undefined ? matched.preview.hook_preview : null;
}
