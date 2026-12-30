import { VIETNAM_PROVINCES } from "../provinces.js";
import { getProvinceRegionCode } from "./regional-seals.js";
import type {
  ElevationBand,
  GazetteerLandmark,
  ProvinceGazetteerEntry,
  VietnamRegionCode,
} from "./types.js";

export type { ElevationBand, GazetteerLandmark, ProvinceGazetteerEntry } from "./types.js";

interface ProvinceGazetteerDetail {
  readonly elevationBand: ElevationBand;
  readonly terrainClimate: string;
  readonly culturalHeritage: string;
  readonly folkloreNotes: string;
  readonly craftAndDialect: string;
  readonly archipelagoNote: string | null;
  readonly landmarks: readonly GazetteerLandmark[];
}

const REGION_LABEL_BY_CODE: Readonly<Record<VietnamRegionCode, string>> = {
  BAC: "Bắc Bộ",
  TRUNG: "Trung Bộ & Tây Nguyên",
  NAM: "Nam Bộ",
};

const GAZETTEER_DETAILS_BY_CODE: Readonly<Record<string, ProvinceGazetteerDetail>> = {
  "01": {
    elevationBand: "delta",
    terrainClimate:
      "Đồng bằng châu thổ sông Hồng bằng phẳng, xen kẽ gò đồi Ba Vì – Sóc Sơn ở rìa tây và bắc; bốn mùa rõ rệt với thu heo may, đông se lạnh.",
    culturalHeritage:
      "Kinh đô Thăng Long ngàn năm văn hiến với Hoàng thành, Văn Miếu – Quốc Tử Giám, Hồ Gươm và mạng lưới 36 phố phường cổ.",
    folkloreNotes:
      "Truyền thuyết Rùa Vàng trả gươm, chuyện Tản Viên Sơn Thánh, tiếng mõ canh cửa ô và ký ức đêm sương dưới tán xà cừ cổ.",
    craftAndDialect:
      "Nghề gốm Bát Tràng, lụa Vạn Phúc, cốm Vòng, nón làng Chuông; giọng Bắc chuẩn thanh sắc rành mạch cùng lớp từ vựng phố cổ.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Hồ Gươm & Tháp Rùa",
        lat: 21.0288,
        lng: 105.8525,
        summary: "Trái tim ký ức Thăng Long gắn với truyền thuyết trả gươm báu.",
      },
      {
        name: "Ô Quan Chưởng",
        lat: 21.0365,
        lng: 105.8529,
        summary: "Cửa ô gạch vồ duy nhất còn nguyên vẹn từ thời Lê – Nguyễn.",
      },
      {
        name: "Văn Miếu – Khuê Văn Các",
        lat: 21.0276,
        lng: 105.8355,
        summary: "Biểu tượng hiếu học ngàn năm với 82 bia tiến sĩ đá xanh.",
      },
    ],
  },
  "04": {
    elevationBand: "highland",
    terrainClimate:
      "Cao nguyên đá vôi và thung lũng sông Bằng – sông Quây Sơn vùng biên viễn Đông Bắc; khí hậu mát lành, mùa đông có sương muối.",
    culturalHeritage:
      "Di tích Pác Bó, suối Lê-nin, thác Bản Giốc hùng vĩ và không gian văn hóa dân tộc Tày, Nùng, Mông, Dao.",
    folkloreNotes:
      "Giai thoại nàng tiên thác Bản Giốc, những câu chuyện giữ ải biên thùy và tiếng đàn tính ngân vang bên nếp nhà sàn.",
    craftAndDialect:
      "Nghề rèn dao Phúc Sen, làm giấy bản Quốc Dân, dệt thổ cẩm; làn điệu hát Then – đàn Tính đặc trưng miền non nước.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Thác Bản Giốc",
        lat: 22.855,
        lng: 106.722,
        summary: "Thác nước biên giới nhiều tầng tung bọt trắng xóa giữa núi đá vôi.",
      },
      {
        name: "Khu di tích Pác Bó",
        lat: 22.9765,
        lng: 106.0507,
        summary: "Dòng suối xanh ngọc và hang Cốc Bó gắn với lịch sử cách mạng.",
      },
      {
        name: "Động Ngườm Ngao",
        lat: 22.8439,
        lng: 106.7019,
        summary: "Hang động thạch nhũ cổ hàng trăm triệu năm giữa lòng núi đá.",
      },
    ],
  },
  "08": {
    elevationBand: "highland",
    terrainClimate:
      "Từ cao nguyên đá tai mèo Đồng Văn đến vùng trung du sông Lô – sông Gâm; mùa thu rực rỡ tam giác mạch, mùa đông mây phủ đỉnh đèo.",
    culturalHeritage:
      "Thủ đô Khu giải phóng Tân Trào, công viên địa chất toàn cầu Cao nguyên đá Đồng Văn, Lễ hội Lồng Tông và Chợ tình Khâu Vai.",
    folkloreNotes:
      "Huyền tích Chợ tình Khâu Vai mỗi năm họp một lần đêm 27 tháng Ba âm lịch và chuyện người giữ lửa bên bến sông Lô.",
    craftAndDialect:
      "Nghề dệt lanh Lùng Tám, chạm bạc người Dao, chế tác khèn Mông; tiếng nói giao thoa giữa người Kinh sông Lô và các dân tộc vùng cao.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Cột cờ Lũng Cú",
        lat: 23.3631,
        lng: 105.3164,
        summary: "Điểm cực Bắc thiêng liêng trên đỉnh núi Rồng lộng gió.",
      },
      {
        name: "Đèo Mã Pí Lèng",
        lat: 23.245,
        lng: 105.405,
        summary: "Cung đèo hiểm trở nhìn xuống hẻm vực sông Nho Quế xanh biếc.",
      },
      {
        name: "Cây đa Tân Trào",
        lat: 21.741,
        lng: 105.459,
        summary: "Chứng nhân lịch sử Cách mạng Tháng Tám giữa đại ngàn Việt Bắc.",
      },
    ],
  },
  "11": {
    elevationBand: "highland",
    terrainClimate:
      "Lòng chảo Mường Thanh rộng lớn bao bọc bởi dãy núi Tây Bắc và đèo Pha Đin; nắng gió hanh khô mùa hoa ban tháng Ba.",
    culturalHeritage:
      "Quần thể di tích Chiến trường Điện Biên Phủ (Đồi A1, Hầm Đờ Cát, Cầu Mường Thanh), Thành Bản Phủ và nghệ thuật Xòe Thái.",
    folkloreNotes:
      "Sử thi Tiễn dặn người yêu, huyền thoại hoa ban trắng của nàng Ban và ký ức 56 ngày đêm khoét núi ngủ hầm.",
    craftAndDialect:
      "Dệt thổ cẩm người Thái đen, mây tre đan Nà Tấu, rượu sâu chít; âm sắc Thái – Mông hòa quyện cùng giọng Bắc trung du.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Đồi A1 Điện Biên",
        lat: 21.3842,
        lng: 103.0254,
        summary: "Cứ điểm lịch sử ghi dấu trận quyết chiến năm 1954.",
      },
      {
        name: "Cánh đồng Mường Thanh",
        lat: 21.391,
        lng: 103.008,
        summary: "Vựa lúa lớn nhất Tây Bắc trải dài bên dòng sông Nậm Rốm.",
      },
      {
        name: "Đèo Pha Đin",
        lat: 21.576,
        lng: 103.504,
        summary: "Nơi giao hòa trời đất giữa Điện Biên và Sơn La trong biển mây.",
      },
    ],
  },
  "12": {
    elevationBand: "highland",
    terrainClimate:
      "Địa hình chia cắt mạnh ở thượng nguồn sông Đà với nhiều đỉnh núi trên 2.500m như Pu Si Lung, Bạch Mộc Lương Tử và đèo Ô Quy Hồ.",
    culturalHeritage:
      "Đỉnh Đèo Ô Quy Hồ, động Pu Sam Cáp, bản Sin Suối Hồ và lễ hội Gầu Tào, Kin Lẩu Khẩu Mẩu vùng cao.",
    folkloreNotes:
      "Truyền thuyết đôi chim Ô Quy Hồ khắc khoải trên đỉnh đèo mây phủ và chuyện những bản trình tường đất giữ ấm qua mùa băng giá.",
    craftAndDialect:
      "Chạm khắc bạc người Hà Nhì, thêu áo cổ người Dao Khâu, trà cổ thụ Sìn Hồ; ngôn ngữ đa sắc thái của hơn hai mươi dân tộc.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Đèo Ô Quy Hồ",
        lat: 22.3568,
        lng: 103.7706,
        summary: "Cung đèo mây trắng nối Lai Châu với dãy Hoàng Liên Sơn.",
      },
      {
        name: "Cao nguyên Sìn Hồ",
        lat: 22.358,
        lng: 103.249,
        summary: "Nóc nhà mờ sương quanh năm với rừng thảo quả và phiên chợ cuối tuần.",
      },
      {
        name: "Bản Sin Suối Hồ",
        lat: 22.581,
        lng: 103.503,
        summary: "Bản người Mông giữa rừng phong lan và thác Trái Tim.",
      },
    ],
  },
  "14": {
    elevationBand: "highland",
    terrainClimate:
      "Hai cao nguyên rộng Mộc Châu và Nà Sản xen giữa thung lũng sông Đà và sông Mã; sương mù bảng lảng trên biển mây Tà Xùa.",
    culturalHeritage:
      "Nhà tù Sơn La, cây đào Tô Hiệu, đồi chè trái tim Mộc Châu, cầu Pá Uôn và văn hóa múa xòe, hát khắp.",
    folkloreNotes:
      "Chuyện hang Dơi ngũ sắc, truyền thuyết Thác Dải Yếm gắn kết tình duyên đôi lứa và đêm trăng trên hồ thủy điện sông Đà.",
    craftAndDialect:
      "Dệt khăn piêu người Thái, làm giấy dó người Mông, chế biến chè shan tuyết; câu chào tiếng Thái ấm áp bên bếp lửa nhà sàn.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Cao nguyên Mộc Châu",
        lat: 20.841,
        lng: 104.642,
        summary: "Đồi chè xanh ngát và thung lũng mận trắng mỗi độ xuân về.",
      },
      {
        name: "Sống lưng khủng long Tà Xùa",
        lat: 21.309,
        lng: 104.458,
        summary: "Sống núi săn biển mây bồng bềnh nơi thượng ngàn Bắc Yên.",
      },
      {
        name: "Di tích Nhà tù Sơn La",
        lat: 21.3268,
        lng: 103.9036,
        summary: "Chứng tích ý chí bất khuất bên gốc đào Tô Hiệu lịch sử.",
      },
    ],
  },
  "15": {
    elevationBand: "highland",
    terrainClimate:
      "Nơi con sông Hồng chảy vào đất Việt, ôm trọn dãy Hoàng Liên Sơn hùng vĩ với đỉnh Fansipan 3.143m và thung lũng Mù Cang Chải.",
    culturalHeritage:
      "Quần thể ruộng bậc thang Mù Cang Chải, thị xã sương mù Sa Pa, Đền Thượng Lào Cai và chợ phiên Bắc Hà rực rỡ sắc màu.",
    folkloreNotes:
      "Huyền thoại thác Bạc – cầu Mây, tiếng sáo gọi bạn giữa rừng trúc Sa Pa và những đêm chợ tình mù sương nơi phố núi.",
    craftAndDialect:
      "Nhuộm chàm vẽ sáp ong trên vải lanh, rèn nông cụ, nấu rượu ngô Bắc Hà; từ vựng miền sơn cước hòa cùng giọng xuôi sông Hồng.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Đỉnh Fansipan",
        lat: 22.3033,
        lng: 103.775,
        summary: "Nóc nhà Đông Dương cao 3.143 m giữa đại ngàn Hoàng Liên.",
      },
      {
        name: "Thung lũng Mường Hoa",
        lat: 22.313,
        lng: 103.872,
        summary: "Ruộng bậc thang uốn lượn và bãi đá cổ khắc ký tự bí ẩn.",
      },
      {
        name: "Đồi Mâm Xôi Mù Cang Chải",
        lat: 21.825,
        lng: 104.142,
        summary: "Kiệt tác ruộng bậc thang vàng óng mùa lúa chín vùng cao.",
      },
    ],
  },
  "19": {
    elevationBand: "midland",
    terrainClimate:
      "Trung du và núi thấp chuyển tiếp từ vùng hồ Ba Bể – dãy Ngân Sơn xuống đồng bằng Bắc Bộ; nổi tiếng đất trà Tân Cương đẫm sương mai.",
    culturalHeritage:
      "ATK Định Hóa, Khu di tích Núi Cốc, Vườn quốc gia Ba Bể, đền Đuổm và di sản hát Then – đàn Tính Tày Nùng.",
    folkloreNotes:
      "Sự tích hồ Ba Bể gắn với bà lão ăn xin và chiếc vỏ trấu hóa thuyền cứu người, cùng truyền thuyết tình sử Hồ Núi Cốc.",
    craftAndDialect:
      "Sao chè thủ công Tân Cương, đan thuyền độc mộc Ba Bể, làm bánh chưng Bờ Đậu; giọng trung du Bắc Bộ mộc mạc giàu thanh điệu.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Hồ Ba Bể",
        lat: 22.4167,
        lng: 105.6167,
        summary: "Hồ nước ngọt tự nhiên trên núi đá vôi xanh biếc quanh năm.",
      },
      {
        name: "Đồi chè Tân Cương",
        lat: 21.552,
        lng: 105.751,
        summary: "Thủ phủ đệ nhất danh trà thơm cốm bên dòng sông Công.",
      },
      {
        name: "ATK Định Hóa",
        lat: 21.869,
        lng: 105.629,
        summary: "An toàn khu trung tâm kháng chiến giữa rừng tre nứa Việt Bắc.",
      },
    ],
  },
  "20": {
    elevationBand: "midland",
    terrainClimate:
      "Miền núi đá vôi xen thung lũng sông Kỳ Cùng chảy ngược về phương Bắc; đỉnh Mẫu Sơn đón gió bấc và sương tuyết mùa đông.",
    culturalHeritage:
      "Ải Chi Lăng lịch sử, Thành nhà Mạc, động Nhị Thanh – Tam Thanh, đền Kỳ Cùng – Tả Phủ và phố chợ Kỳ Lừa.",
    folkloreNotes:
      "Truyền thuyết Nàng Tô Thị bế con hóa đá chờ chồng trên đỉnh núi và câu chuyện tướng giữ ải Chi Lăng ngàn đời.",
    craftAndDialect:
      "Trưng cất tinh dầu hồi Xứ Lạng, nấu rượu Mẫu Sơn men lá, làm bánh ngải; tiếng Tày – Nùng xứ Lạng hòa cùng giọng phố biên.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Ải Chi Lăng",
        lat: 21.662,
        lng: 106.565,
        summary: "Thung lũng đá vôi hẹp gắn với những chiến công giữ nước oanh liệt.",
      },
      {
        name: "Đỉnh Mẫu Sơn",
        lat: 21.849,
        lng: 106.956,
        summary: "Quần thể núi mây gió lộng với những biệt thự đá cổ phủ rêu.",
      },
      {
        name: "Động Tam Thanh",
        lat: 21.855,
        lng: 106.748,
        summary: "Ngôi chùa trong hang đá cổ có bia khắc thơ Ngô Thì Sĩ.",
      },
    ],
  },
  "22": {
    elevationBand: "coastal",
    terrainClimate:
      "Bờ biển khúc khuỷu hàng nghìn đảo đá vôi vịnh Hạ Long – Bái Tử Long kết nối non thiêng Yên Tử và đảo tiền tiêu Cô Tô.",
    culturalHeritage:
      "Di sản thiên nhiên thế giới Vịnh Hạ Long, Thiền phái Trúc Lâm Yên Tử, di tích Bạch Đằng và đình Trà Cổ nơi địa đầu Đông Bắc.",
    folkloreNotes:
      "Truyền thuyết đàn rồng hạ phàm nhả ngọc dựng thành đảo đá, chuyện cọc gỗ Bạch Đằng và nhật ký ngọn hải đăng Cô Tô.",
    craftAndDialect:
      "Chế tác than đá mỹ nghệ, đóng tàu vỏ gỗ vùng vịnh, làm chả mực giã tay; giọng vùng mỏ phóng khoáng pha nét duyên hải Bắc Bộ.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Vịnh Hạ Long",
        lat: 20.9101,
        lng: 107.1839,
        summary: "Kỳ quan nghìn đảo đá vôi nổi trên mặt nước ngọc bích.",
      },
      {
        name: "Non thiêng Yên Tử",
        lat: 21.158,
        lng: 106.716,
        summary: "Nơi Phật hoàng Trần Nhân Tông tu hành lập Thiền phái Trúc Lâm.",
      },
      {
        name: "Hải đăng Cô Tô",
        lat: 20.985,
        lng: 107.768,
        summary: "Mắt biển vùng Đông Bắc soi sáng hải trình vịnh Bắc Bộ.",
      },
    ],
  },
  "24": {
    elevationBand: "delta",
    terrainClimate:
      "Đồng bằng sông Cầu – sông Thương – sông Lục Nam xen đồi trung du Yên Thế và rừng nguyên sinh Tây Yên Tử.",
    culturalHeritage:
      "Dân ca Quan họ Kinh Bắc, Đền Đô triều Lý, chùa Dâu, chùa Bút Tháp, chùa Vĩnh Nghiêm mộc bản và thành cổ Xương Giang.",
    folkloreNotes:
      "Chuyện liền anh liền chị trao nón quai thao trên bến sông Cầu, chuyện Thánh Gióng để lại dấu chân và khí phách khởi nghĩa Yên Thế.",
    craftAndDialect:
      "Tranh dân gian Đông Hồ, gốm Phù Lãng, đúc đồng Đại Bái, mỳ Chũ; tiếng Kinh Bắc ngọt ngào ngân vang câu hát đối đáp.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Chùa Bút Tháp",
        lat: 21.063,
        lng: 106.032,
        summary: "Ngôi cổ tự bên sông Đuống nổi tiếng với tượng Phật nghìn mắt nghìn tay.",
      },
      {
        name: "Đền Đô",
        lat: 21.114,
        lng: 105.959,
        summary: "Nơi thờ tám vị vua triều Lý giữa ao bán nguyệt trầm mặc.",
      },
      {
        name: "Tây Yên Tử",
        lat: 21.179,
        lng: 106.712,
        summary: "Sườn tây núi thiêng nối liền con đường hoằng dương Phật pháp.",
      },
    ],
  },
  "25": {
    elevationBand: "midland",
    terrainClimate:
      "Vùng đất Tổ ngã ba Bạch Hạc nơi sông Đà, sông Lô hợp lưu sông Hồng, nối liền đồi trung du Tam Đảo và núi đá vôi Tây Bắc.",
    culturalHeritage:
      "Khu di tích Đền Hùng, hát Xoan Phú Thọ, danh thắng Tây Thiên – Tam Đảo, văn hóa Chiêng Mường và thủy điện sông Đà.",
    folkloreNotes:
      "Truyền thuyết Con Rồng Cháu Tiên, Sơn Tinh – Thủy Tinh trên núi Tản, bánh chưng bánh giầy Lang Liêu và sử thi Đẻ đất đẻ nước.",
    craftAndDialect:
      "Gốm Hương Canh, nón lá Sai Nga, đan mây tre, chế tác cồng chiêng Mường; tiếng nói cổ bảo lưu nhiều âm tiết Việt – Mường.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Đền Hùng · Núi Nghĩa Lĩnh",
        lat: 21.3679,
        lng: 105.3235,
        summary: "Đất Tổ linh thiêng thờ các Vua Hùng dưới tán rừng cổ thụ.",
      },
      {
        name: "Tam Đảo",
        lat: 21.456,
        lng: 105.644,
        summary: "Ba đỉnh núi mây mù ôm ấp nhà thờ đá cổ và rừng thông.",
      },
      {
        name: "Hồ Thủy điện Hòa Bình",
        lat: 20.809,
        lng: 105.326,
        summary: "Biển hồ giữa núi đá vôi sông Đà vang tiếng chiêng Mường.",
      },
    ],
  },
  "31": {
    elevationBand: "coastal",
    terrainClimate:
      "Cửa biển lớn nhất miền Bắc kết nối đồng bằng xứ Đông trù phú với quần đảo Cát Bà và đảo Bạch Long Vĩ giữa vịnh Bắc Bộ.",
    culturalHeritage:
      "Cụm di tích Bạch Đằng Giang, Côn Sơn – Kiếp Bạc, Nhà hát lớn Hải Phòng, Đồ Sơn và Khu dự trữ sinh quyển Cát Bà.",
    folkloreNotes:
      "Ký ức mùa hoa phượng đỏ trên bến Cảng, tiếng còi tàu đêm sương mù và truyền thuyết Hưng Đạo Vương đánh giặc trên sông Bạch Đằng.",
    craftAndDialect:
      "Nghề làm bánh đa cua, nước mắm Cát Hải, tạc tượng Bảo Hà, gốm Chu Đậu; chất giọng Cảng thẳng thắn, mạnh mẽ và ấm tình.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Đảo Cát Bà · Vịnh Lan Hạ",
        lat: 20.7278,
        lng: 107.047,
        summary: "Quần đảo đá vôi xanh thẫm với làng chài cổ Cái Bèo.",
      },
      {
        name: "Khu di tích Bạch Đằng Giang",
        lat: 20.955,
        lng: 106.762,
        summary: "Bãi cọc huyền thoại gắn với ba lần đại thắng trên dòng sông lịch sử.",
      },
      {
        name: "Côn Sơn – Kiếp Bạc",
        lat: 21.147,
        lng: 106.382,
        summary: "Thắng cảnh rừng thông gắn với Nguyễn Trãi và Trần Hưng Đạo.",
      },
    ],
  },
  "33": {
    elevationBand: "delta",
    terrainClimate:
      "Đồng bằng sông Hồng – sông Luộc phù sa màu mỡ tiếp giáp biển Đông với rừng ngập mặn Thái Thụy – Tiền Hải.",
    culturalHeritage:
      "Quần thể thương cảng cổ Phố Hiến, chùa Chuông, chùa Keo kiệt tác gỗ lim, đền Trần và cái nôi nghệ thuật Chèo Bắc Bộ.",
    folkloreNotes:
      "Câu ca 'Thứ nhất Kinh Kỳ, thứ nhì Phố Hiến', chuyện Chử Đồng Tử – Tiên Dung bãi Tự Nhiên và tiếng trống chèo đêm hội làng.",
    craftAndDialect:
      "Chạm bạc Đồng Xâm, dệt đũi Nam Cao, làm hương xạ Cao Thôn, nhãn lồng tiến vua; giọng đồng bằng châu thổ êm dịu.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Quần thể Phố Hiến",
        lat: 20.646,
        lng: 106.051,
        summary: "Dấu tích thương cảng quốc tế phồn hoa thế kỷ XVII bên sông Hồng.",
      },
      {
        name: "Chùa Keo",
        lat: 20.362,
        lng: 106.298,
        summary: "Ngôi chùa cổ dựng bằng gỗ lim không dùng đinh sắt bên sông Hồng.",
      },
      {
        name: "Đền Đa Hòa",
        lat: 20.892,
        lng: 105.915,
        summary: "Nơi lưu giữ thiên tình sử bất tử Chử Đồng Tử và Tiên Dung.",
      },
    ],
  },
  "37": {
    elevationBand: "delta",
    terrainClimate:
      "Đồng bằng châu thổ sông Đáy hòa quyện núi đá vôi ngập nước Tràng An – Tam Cốc và bờ biển phù sa Kim Sơn – Giao Thủy.",
    culturalHeritage:
      "Kinh đô Hoa Lư, Di sản kép Tràng An, Phủ Dầy tín ngưỡng Thờ Mẫu, Đền Trần Nam Định, Nhà thờ đá Phát Diệm và chùa Tam Chúc.",
    folkloreNotes:
      "Chuyện Đinh Bộ Lĩnh cờ lau tập trận, truyền thuyết Thánh Mẫu Liễu Hạnh giáng trần và tiếng chuông chùa Bái Đính vang qua thung lũng.",
    craftAndDialect:
      "Chế tác đá mỹ nghệ Ninh Vân, thêu ren Văn Lâm, cói Kim Sơn, sơn mài Cát Đằng; thanh âm trầm ấm vùng cửa ngõ Bắc – Trung.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Quần thể Tràng An · Hoa Lư",
        lat: 20.2506,
        lng: 105.901,
        summary: "Cố đô đá dựng và hệ thống hang xuyên thủy kỳ ảo.",
      },
      {
        name: "Nhà thờ đá Phát Diệm",
        lat: 20.092,
        lng: 106.086,
        summary: "Kiến trúc giao thoa đình chùa Việt và thánh đường đá phương Tây.",
      },
      {
        name: "Quần thể Phủ Dầy",
        lat: 20.366,
        lng: 106.058,
        summary: "Trung tâm thực hành tín ngưỡng thờ Mẫu Tam Phủ của người Việt.",
      },
    ],
  },
  "38": {
    elevationBand: "coastal",
    terrainClimate:
      "Địa hình chuyển tiếp đầy đủ núi cao Pù Luông, trung du Lam Kinh, đồng bằng sông Mã và bờ biển Sầm Sơn – Hải Tiến.",
    culturalHeritage:
      "Thành nhà Hồ bằng đá khối khổng lồ, Khu di tích Lam Kinh, cầu Hàm Rồng, văn hóa Đông Sơn và suối cá thần Cẩm Lương.",
    folkloreNotes:
      "Huyền tích Lê Lợi trả gươm, chuyện Trống đồng Đông Sơn bên bờ sông Mã và câu hát dô kéo thuyền vượt ghềnh thác.",
    craftAndDialect:
      "Đúc đồng Trà Đông, dệt thổ cẩm Pù Luông, làm cói Nga Sơn, nem chua xứ Thanh; giọng Bắc Trung Bộ chắc khỏe và giàu thanh điệu cổ.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Thành nhà Hồ",
        lat: 20.078,
        lng: 105.605,
        summary: "Kinh thành đá vôi ghép khít kỳ vĩ từ cuối thế kỷ XIV.",
      },
      {
        name: "Khu di tích Lam Kinh",
        lat: 19.914,
        lng: 105.414,
        summary: "Đất phát tích cuộc khởi nghĩa Lam Sơn giữa rừng cổ thụ.",
      },
      {
        name: "Khu bảo tồn Pù Luông",
        lat: 20.448,
        lng: 105.162,
        summary: "Ruộng bậc thang và guồng nước tre bên sườn núi đá vôi.",
      },
    ],
  },
  "40": {
    elevationBand: "coastal",
    terrainClimate:
      "Tỉnh có diện tích lớn nhất Việt Nam, trải dài từ đỉnh Pu Xai Lai Leng miền Tây qua dòng sông Lam xuống biển Cửa Lò.",
    culturalHeritage:
      "Làng Sen Kim Liên, đền Cuông, thành cổ Vinh, Vườn quốc gia Pù Mát và di sản Dân ca Ví, Giặm Nghệ Tĩnh.",
    folkloreNotes:
      "Câu ví đò đưa đêm trăng trên sông Lam, chuyện An Dương Vương bên bờ biển Diễn Châu và ký ức gió Lào bỏng rát.",
    craftAndDialect:
      "Dệt thổ cẩm Con Cuông, nước mắm Cửa Hội, tương Nam Đàn; phương ngữ Nghệ giữ nhiều từ Việt cổ mộc mạc mà sâu sắc.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Làng Sen · Kim Liên",
        lat: 18.677,
        lng: 105.554,
        summary: "Làng quê thanh bình với hàng rào râm bụt và ao sen ngát hương.",
      },
      {
        name: "Sông Lam · Núi Quyết",
        lat: 18.647,
        lng: 105.689,
        summary: "Dòng Lam uốn lượn bên Phượng Hoàng Trung Đô xưa.",
      },
      {
        name: "Vườn quốc gia Pù Mát",
        lat: 18.967,
        lng: 104.832,
        summary: "Đại ngàn Trường Sơn với thác Khe Kèm và sông Giăng xanh thẳm.",
      },
    ],
  },
  "42": {
    elevationBand: "coastal",
    terrainClimate:
      "Kẹp giữa dãy Trường Sơn Bắc – đèo Ngang và biển Đông, nổi tiếng dải núi Hồng Lĩnh 99 ngọn soi bóng xuống dòng sông La.",
    culturalHeritage:
      "Khu lưu niệm Đại thi hào Nguyễn Du, Ngã ba Đồng Lộc, chùa Hương Tích trên núi Hồng, biển Thiên Cầm và Hoành Sơn Quan.",
    folkloreNotes:
      "Tiếng đàn Kiều vọng bên bến Giang Đình, truyền thuyết chim phượng hoàng đậu trên chín mươi chín đỉnh Hồng Lĩnh.",
    craftAndDialect:
      "Kẹo cu đơ, nón lá Ba Giang, rèn Trung Lương, đan lát; giọng Hà Tĩnh trầm nặng, lưu giữ nguyên vẹn thanh sắc cổ.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Khu lưu niệm Nguyễn Du",
        lat: 18.674,
        lng: 105.768,
        summary: "Quê hương tác giả Truyện Kiều bên dòng sông Lam – Nghi Xuân.",
      },
      {
        name: "Ngã ba Đồng Lộc",
        lat: 18.436,
        lng: 105.735,
        summary: "Tọa độ lịch sử thiêng liêng trên tuyến đường Trường Sơn.",
      },
      {
        name: "Biển Thiên Cầm",
        lat: 18.257,
        lng: 106.115,
        summary: "Bờ biển hình cánh cung nghe tiếng gió thông như đàn trời.",
      },
    ],
  },
  "44": {
    elevationBand: "coastal",
    terrainClimate:
      "Dải đất eo hẹp miền Trung nối từ dãy đá vôi Phong Nha – Kẻ Bàng qua sông Bến Hải, Thạch Hãn tới cửa biển Nhật Lệ – Cửa Việt.",
    culturalHeritage:
      "Di sản Phong Nha – Kẻ Bàng, Thành cổ Quảng Trị, cầu Hiền Lương – vĩ tuyến 17, địa đạo Vịnh Mốc và Lũy Thầy.",
    folkloreNotes:
      "Ký ức dòng sông Thạch Hãn thả hoa đăng đêm rằm, chuyện hang Sơn Đoòng kỳ vĩ và điệu hò khoan Lệ Thủy vang sông Kiến Giang.",
    craftAndDialect:
      "Làng nón Quy Hậu, chổi đót, nước mắm Mỹ Thủy, khoai deo; phương ngữ Quảng Bình – Quảng Trị đậm đặc hồn cát gió.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Phong Nha – Kẻ Bàng",
        lat: 17.591,
        lng: 106.283,
        summary: "Vương quốc hang động kỳ vĩ giữa núi đá vôi cổ nhất châu Á.",
      },
      {
        name: "Cầu Hiền Lương · Sông Bến Hải",
        lat: 17.004,
        lng: 107.052,
        summary: "Cây cầu lịch sử chia đôi hai bờ một thời và khát vọng thống nhất.",
      },
      {
        name: "Thành cổ Quảng Trị",
        lat: 16.753,
        lng: 107.185,
        summary: "Bức tường gạch rêu phong bên dòng sông Thạch Hãn trầm mặc.",
      },
    ],
  },
  "46": {
    elevationBand: "coastal",
    terrainClimate:
      "Từ đỉnh Bạch Mã mù sương đổ ra đầm phá Tam Giang – Cầu Hai rộng lớn, ôm lấy dòng sông Hương êm đềm giữa lòng cố đô.",
    culturalHeritage:
      "Quần thể di tích Cố đô Huế (Đại Nội, Ngọ Môn, các lăng tẩm, chùa Thiên Mụ), Nhã nhạc cung đình và cầu Trường Tiền.",
    folkloreNotes:
      "Tiếng chuông chùa Thiên Mụ ngân qua sương sớm, giọng hò mái nhì trên đầm phá Tam Giang và ký ức mưa dầm phố Huế.",
    craftAndDialect:
      "Làm nón bài thơ, hoa giấy Thanh Tiên, đúc đồng Phường Đúc, pháp lam Huế; giọng Huế nhỏ nhẹ giàu từ láy cổ kính.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Đại Nội · Ngọ Môn Huế",
        lat: 16.4673,
        lng: 107.5789,
        summary: "Cổng chính Hoàng thành triều Nguyễn nhìn ra Kỳ Đài và sông Hương.",
      },
      {
        name: "Chùa Thiên Mụ",
        lat: 16.4535,
        lng: 107.545,
        summary: "Tháp Phước Duyên bảy tầng soi bóng xuống khúc sông Hương uốn lượn.",
      },
      {
        name: "Phá Tam Giang",
        lat: 16.588,
        lng: 107.555,
        summary: "Hệ đầm phá nước lợ lớn nhất Đông Nam Á rực sáng ánh bình minh.",
      },
    ],
  },
  "48": {
    elevationBand: "coastal",
    terrainClimate:
      "Từ đèo Hải Vân và đỉnh Bà Nã qua lưu vực sông Hàn – Thu Bồn tới phố cổ Hội An, Cù Lao Chàm và đặc khu Hoàng Sa giữa Biển Đông.",
    culturalHeritage:
      "Phố cổ Hội An, Thánh địa Mỹ Sơn, Ngũ Hành Sơn, cầu Rồng sông Hàn và những đội hùng binh Hoàng Sa thuở trước.",
    folkloreNotes:
      "Đêm rằm Hội An thả hoa đăng trên sông Hoài, tiếng sóng vỗ bán đảo Sơn Trà và nhật ký những người giữ biển Hoàng Sa.",
    craftAndDialect:
      "Nghề làm đèn lồng Hội An, điêu khắc đá Non Nước, mộc Kim Bồng, gốm Thanh Hà; giọng Quảng – Đà rổn rảng chân tình.",
    archipelagoNote:
      "Đặc khu Hoàng Sa trực thuộc TP. Đà Nẵng — Quần đảo Hoàng Sa (Việt Nam) thiêng liêng giữa Biển Đông, gắn với Hải đội Hoàng Sa lịch sử.",
    landmarks: [
      {
        name: "Chùa Cầu Hội An",
        lat: 15.8771,
        lng: 108.3261,
        summary: "Cây cầu mái ngói âm dương cổ kính bắc qua nhánh sông Hoài.",
      },
      {
        name: "Cầu Rồng · Sông Hàn",
        lat: 16.0611,
        lng: 108.2275,
        summary: "Nhịp cầu vươn ra biển Đông giữa thành phố bên đèo Hải Vân.",
      },
      {
        name: "Hải đăng Quần đảo Hoàng Sa",
        lat: 16.5333,
        lng: 111.6167,
        summary: "Ngọn đèn biển khẳng định chủ quyền Quần đảo Hoàng Sa (Việt Nam).",
      },
    ],
  },
  "51": {
    elevationBand: "coastal",
    terrainClimate:
      "Từ vùng ngã ba Đông Dương – đỉnh Ngọc Linh 2.598m dốc về đồng bằng sông Trà Khúc và vươn ra đảo núi lửa Lý Sơn.",
    culturalHeritage:
      "Núi Thiên Ấn – sông Trà, thành cổ Châu Sa, nhà rông Kon Tum, văn hóa Sa Huỳnh và Lễ Khao lề thế lính Hoàng Sa trên đảo Lý Sơn.",
    folkloreNotes:
      "Câu chuyện những chiếc thuyền câu mang theo thẻ tre và nẹp gỗ hướng về Hoàng Sa mỗi tháng Hai âm lịch trên đảo Lý Sơn.",
    craftAndDialect:
      "Nghề làm đường phổi, mạch nha Quảng Ngãi, trồng tỏi trên cát núi lửa Lý Sơn, dệt thổ cẩm Ba Na – Xơ Đăng.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Đảo Lý Sơn · Chùa Hang",
        lat: 15.381,
        lng: 109.118,
        summary: "Đảo núi lửa tiền tiêu lưu giữ Lễ Khao lề thế lính Hoàng Sa.",
      },
      {
        name: "Núi Thiên Ấn · Sông Trà",
        lat: 15.134,
        lng: 108.821,
        summary: "Ngọn núi hình ấn triện bên dòng Trà Khúc và bờ xe nước cổ.",
      },
      {
        name: "Nhà thờ gỗ Kon Tum",
        lat: 14.349,
        lng: 108.007,
        summary: "Kiến trúc gỗ cà chít kết hợp mái nhà rông Tây Nguyên độc đáo.",
      },
    ],
  },
  "52": {
    elevationBand: "highland",
    terrainClimate:
      "Cao nguyên bazan Pleiku lộng gió nối liền dãy Trường Sơn Nam xuống đồng bằng ven biển Bình Định – Quy Nhơn và bán đảo Phương Mai.",
    culturalHeritage:
      "Biển Hồ T'Nưng, Không gian văn hóa Cồng chiêng Tây Nguyên, tháp Chăm Bánh Ít – Đôi, Bảo tàng Quang Trung và võ cổ truyền Bình Định.",
    folkloreNotes:
      "Sử thi Đăm Săn vang bên bếp lửa nhà rông, tiếng trống trận Tây Sơn oai hùng và huyền tích đôi mắt Pleiku.",
    craftAndDialect:
      "Chế tác cồng chiêng, tạc tượng nhà mồ, làm nón ngựa Phú Gia, rượu Bầu Đá; giọng Gia Lai hào sảng giao thoa đại ngàn và biển cả.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Biển Hồ Pleiku",
        lat: 14.048,
        lng: 108.002,
        summary: "Miệng núi lửa cổ ngập nước xanh thẳm giữa đồi thông cao nguyên.",
      },
      {
        name: "Tháp Bánh Ít",
        lat: 13.868,
        lng: 109.139,
        summary: "Cụm tháp gạch Chăm Pa uy nghi trên đỉnh đồi nhìn ra sông Kôn.",
      },
      {
        name: "Eo Gió · Kỳ Co Quy Nhơn",
        lat: 13.882,
        lng: 109.308,
        summary: "Vách đá uốn lượn ôm trọn eo biển xanh ngọc miền Đất Võ.",
      },
    ],
  },
  "56": {
    elevationBand: "coastal",
    terrainClimate:
      "Bờ biển vịnh sâu Nha Trang – Cam Ranh – Vĩnh Hy nối tiếp vùng nắng gió khô hạn Ninh Thuận và đặc khu Trường Sa ngoài khơi Biển Đông.",
    culturalHeritage:
      "Tháp Bà Ponagar, Tháp Po Klong Garai, Hải dương học Nha Trang, nghệ thuật gốm Chăm Bàu Trúc và hệ thống hải đăng Trường Sa.",
    folkloreNotes:
      "Truyền thuyết Thiên Y A Na, câu chuyện cây phong ba chịu bão trên đảo Sinh Tồn và tiếng sóng đêm vịnh Nha Trang.",
    craftAndDialect:
      "Gốm Bàu Trúc nặn tay không bàn xoay, dệt thổ cẩm Mỹ Nghiệp, làm yến sào – trầm hương; giọng duyên hải Nam Trung Bộ ấm vang.",
    archipelagoNote:
      "Đặc khu Trường Sa trực thuộc tỉnh Khánh Hòa — Quần đảo Trường Sa (Việt Nam) kiên cường nơi đầu sóng ngọn gió Biển Đông.",
    landmarks: [
      {
        name: "Tháp Bà Ponagar",
        lat: 12.2654,
        lng: 109.1954,
        summary: "Quần thể kiến trúc Chăm Pa cổ kính bên cửa sông Cái Nha Trang.",
      },
      {
        name: "Tháp Po Klong Garai",
        lat: 11.598,
        lng: 108.952,
        summary: "Cụm tháp gạch đỏ rực trên đồi Trầu giữa nắng gió Phan Rang.",
      },
      {
        name: "Hải đăng Quần đảo Trường Sa",
        lat: 9.65,
        lng: 114.25,
        summary: "Ngọn đèn chủ quyền giữa Quần đảo Trường Sa (Việt Nam).",
      },
    ],
  },
  "66": {
    elevationBand: "highland",
    terrainClimate:
      "Cao nguyên Đắk Lắk đất đỏ bazan với cụm thác Dray Nur – Gia Long đổ ra sông Ba và nối xuống Ghềnh Đá Đĩa ven biển Phú Yên.",
    culturalHeritage:
      "Nhà dài Ê Đê, Buôn Đôn voi bản, Bảo tàng Cà phê, tháp Nhạn Tuy Hòa và kỳ quan đá bazan Ghềnh Đá Đĩa.",
    folkloreNotes:
      "Chuyện chàng Đăm Săn đi bắt Nữ thần Mặt Trời, tiếng chiêng đồng vang qua thác nước và ký ức hải trình Tàu Không Số Vũng Rô.",
    craftAndDialect:
      "Đan gùi mây, chế tác đàn T'rưng – K'ni, rang xay cà phê Ban Mê, đan thuyền thúng ven biển; giọng nói khỏe khoắn giữa gió đại ngàn.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Thác Dray Nur",
        lat: 12.553,
        lng: 107.889,
        summary: "Bức tường nước trắng xóa nối đôi bờ sông Sêrêpốk huyền thoại.",
      },
      {
        name: "Ghềnh Đá Đĩa",
        lat: 13.353,
        lng: 109.294,
        summary: "Hàng vạn cột đá bazan lục lăng xếp chồng bên sóng biển Đông.",
      },
      {
        name: "Mũi Điện · Bãi Môn",
        lat: 12.898,
        lng: 109.459,
        summary: "Ngọn hải đăng đón ánh bình minh đầu tiên trên đất liền Việt Nam.",
      },
    ],
  },
  "68": {
    elevationBand: "highland",
    terrainClimate:
      "Cao nguyên Lâm Viên – Mơ Nông se lạnh sương mù quanh rừng thông Đà Lạt, nối xuống vùng cát trắng gió biển Mũi Né – Phan Thiết.",
    culturalHeritage:
      "Hồ Xuân Hương, Ga Đà Lạt cổ kính, cao nguyên Lang Biang, hồ Tà Đùng, tháp Pô Sah Inư và trường Dục Thanh Phan Thiết.",
    folkloreNotes:
      "Huyền thoại tình sử chàng K'Lang và nàng H'Biang, tiếng còi tàu răng cưa qua đèo Ngoạn Mục và chuyện đèn dầu trong rừng thông.",
    craftAndDialect:
      "Trồng hoa trà – dâu tây, làm nước mắm Phan Thiết, đan len Đà Lạt; chất giọng nhẹ trầm giữa phố núi mù sương.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Hồ Xuân Hương · Ga Đà Lạt",
        lat: 11.9415,
        lng: 108.4549,
        summary: "Mặt hồ bán nguyệt giữa rừng thông và nhà ga kiến trúc Đông Dương cổ.",
      },
      {
        name: "Đỉnh Lang Biang",
        lat: 12.047,
        lng: 108.438,
        summary: "Đỉnh núi mờ sương lưu giữ chuyện tình huyền thoại miền cao nguyên.",
      },
      {
        name: "Mũi Né · Đồi Cát Bay",
        lat: 10.951,
        lng: 108.293,
        summary: "Đồi cát đổi hình theo gió biển bên làng chài rực ánh bình minh.",
      },
    ],
  },
  "75": {
    elevationBand: "midland",
    terrainClimate:
      "Vùng chuyển tiếp từ cao nguyên bazan xuống đồng bằng sông Đồng Nai với Vườn quốc gia Cát Tiên, hồ Trị An và núi Chứa Chan.",
    culturalHeritage:
      "Văn miếu Trấn Biên, thành cổ Biên Hòa, Vườn quốc gia Cát Tiên, Khu di tích Chiến khu Đ và sóc Bom Bo.",
    folkloreNotes:
      "Tiếng chày giã gạo đêm trăng Sóc Bom Bo, chuyện voi rừng Nam Cát Tiên và những chuyến đò ngang trên sông Đồng Nai.",
    craftAndDialect:
      "Gốm mỹ nghệ Biên Hòa men trổ đồng, điêu khắc đá Bửu Long, chế biến hạt điều Bình Phước; giọng Đông Nam Bộ mộc mạc hào sảng.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Văn miếu Trấn Biên",
        lat: 10.956,
        lng: 106.822,
        summary: "Văn miếu đầu tiên của đất phương Nam dựng từ thế kỷ XVIII.",
      },
      {
        name: "Vườn quốc gia Cát Tiên",
        lat: 11.425,
        lng: 107.428,
        summary: "Rừng mưa nhiệt đới nguyên sinh ôm ấp Bàu Sấu yên bình.",
      },
      {
        name: "Sóc Bom Bo",
        lat: 11.839,
        lng: 107.185,
        summary: "Bản làng S'tiêng gắn với điệu cồng chiêng và tiếng chày giã gạo.",
      },
    ],
  },
  "79": {
    elevationBand: "delta",
    terrainClimate:
      "Đô thị sông nước hợp lưu sông Sài Gòn – Đồng Nai mở rộng ra biển Cần Giờ, bán đảo Vũng Tàu và đặc khu Côn Đảo.",
    culturalHeritage:
      "Bến Nhà Rồng, Nhà thờ Đức Bà, Dinh Độc Lập, Địa đạo Củ Chi, Hải đăng Vũng Tàu và Nghĩa trang Hàng Dương Côn Đảo.",
    folkloreNotes:
      "Ký ức tiếng rao hẻm nhỏ Sài Gòn đêm mưa, ánh đèn cảng Bến Nghé và câu chuyện những người giữ đèn biển Côn Đảo.",
    craftAndDialect:
      "Sơn mài Tương Bình Hiệp, gốm Lái Thiêu, bánh tráng Củ Chi, làm muối Cần Giờ; phương ngữ Nam Bộ phóng khoáng giàu từ mượn phố thị.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Bến Nhà Rồng · Sông Sài Gòn",
        lat: 10.7682,
        lng: 106.7067,
        summary: "Thương cảng lịch sử tại ngã ba sông Sài Gòn – rạch Bến Nghé.",
      },
      {
        name: "Hải đăng Vũng Tàu",
        lat: 10.336,
        lng: 107.076,
        summary: "Ngọn hải đăng cổ nhất Việt Nam trên đỉnh Núi Nhỏ lộng gió.",
      },
      {
        name: "Đặc khu Côn Đảo",
        lat: 8.6833,
        lng: 106.6,
        summary: "Quần đảo tiền tiêu phía Nam với rừng nguyên sinh và di tích thiêng liêng.",
      },
    ],
  },
  "80": {
    elevationBand: "delta",
    terrainClimate:
      "Đồng bằng sông Vàm Cỏ Tây – Vàm Cỏ Đông nổi bật ngọn núi Bà Đen cao 986m sừng sững giữa đồng bằng và vùng ngập nước Đồng Tháp Mười.",
    culturalHeritage:
      "Núi Bà Đen, Tòa Thánh Tây Ninh, Khu di tích Trung ương Cục miền Nam và Làng nổi Tân Lập giữa rừng tràm.",
    folkloreNotes:
      "Truyền thuyết Linh Sơn Thánh Mẫu trên đỉnh Bà Đen mây phủ và điệu đờn ca tài tử vang trên dòng Vàm Cỏ.",
    craftAndDialect:
      "Làm bánh tráng phơi sương Trảng Bàng, muối tôm Tây Ninh, đan đệm bàng; giọng Nam Bộ nhẹ nhàng chân chất vùng biên giới.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Núi Bà Đen",
        lat: 11.374,
        lng: 106.174,
        summary: "Nóc nhà Nam Bộ sừng sững trong biển mây và huyền tích Linh Sơn.",
      },
      {
        name: "Tòa Thánh Tây Ninh",
        lat: 11.314,
        lng: 106.143,
        summary: "Quần thể kiến trúc tôn giáo rực rỡ mang đậm bản sắc phương Nam.",
      },
      {
        name: "Làng nổi Tân Lập",
        lat: 10.752,
        lng: 105.989,
        summary: "Con đường xuyên rừng tràm xanh mướt giữa vùng trũng Vàm Cỏ.",
      },
    ],
  },
  "82": {
    elevationBand: "delta",
    terrainClimate:
      "Vùng châu thổ sông Tiền và Đồng Tháp Mười quanh năm đón mùa nước nổi phù sa đỏ nặng, sen hồng nở rộ trên đồng tràm.",
    culturalHeritage:
      "Lăng cụ Phó bảng Nguyễn Sinh Sắc, Khu di tích Gò Tháp, Vườn quốc gia Tràm Chim, Làng hoa Sa Đéc và Nhà cổ Huỳnh Thủy Lê.",
    folkloreNotes:
      "Chuyện 'Tháp Mười đẹp nhất bông sen', câu hò Đồng Tháp mùa nước nổi và tiếng chim sếu đầu đỏ gọi bầy lúc hoàng hôn.",
    craftAndDialect:
      "Trồng hoa kiểng Sa Đéc, dệt chiếu Định Yên, làm nem Lai Vung, đóng xuồng ghe; tiếng nói miệt sông Tiền mộc mạc tình nghĩa.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Vườn quốc gia Tràm Chim",
        lat: 10.715,
        lng: 105.565,
        summary: "Hệ sinh thái đất ngập nước Đồng Tháp Mười thu nhỏ.",
      },
      {
        name: "Làng hoa Sa Đéc",
        lat: 10.292,
        lng: 105.756,
        summary: "Vườn hoa trăm năm tuổi trồng trên giàn cao soi bóng sông Sa Giang.",
      },
      {
        name: "Di tích Gò Tháp",
        lat: 10.587,
        lng: 105.744,
        summary: "Dấu tích văn hóa Óc Eo cổ xưa giữa cánh đồng sen mênh mông.",
      },
    ],
  },
  "86": {
    elevationBand: "delta",
    terrainClimate:
      "Xứ cù lao trù phú nằm giữa sông Tiền, sông Cổ Chiên và sông Hậu, đan xen rạch dừa nước và bãi bồi phù sa ven biển.",
    culturalHeritage:
      "Văn Thánh Miếu Vĩnh Long, Khu lưu niệm Nguyễn Đình Chiểu, chùa Âng cổ kính và Ao Bà Om của đồng bào Khmer.",
    folkloreNotes:
      "Chuyện mở đất miệt cù lao, câu Lục Vân Tiên râm ran dưới bóng dừa Bến Tre và tiếng trống Chhay-dăm đêm lễ hội Ok Om Bok.",
    craftAndDialect:
      "Lò gạch gốm đỏ Mang Thít bên sông Cổ Chiên, làm kẹo dừa Bến Tre, dệt chiếu Cà Hom; âm sắc miền Tây ngọt ngào êm ái.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Vương quốc gạch gốm Mang Thít",
        lat: 10.178,
        lng: 106.078,
        summary: "Hàng trăm lò gạch nung đỏ rực soi bóng dọc dòng Cổ Chiên.",
      },
      {
        name: "Ao Bà Om · Chùa Âng",
        lat: 9.914,
        lng: 106.322,
        summary: "Hồ nước vuông cổ đại rợp bóng dầu cổ thụ của đất Trà Vinh.",
      },
      {
        name: "Cù lao An Bình",
        lat: 10.274,
        lng: 105.984,
        summary: "Vườn cây trái bốn mùa chằng chịt kênh rạch giữa sông Tiền.",
      },
    ],
  },
  "91": {
    elevationBand: "delta",
    terrainClimate:
      "Từ đầu nguồn sông Tiền – sông Hậu và vùng Thất Sơn huyền bí vươn ra biển Tây với đảo ngọc Phú Quốc và quần đảo Nam Du – Thổ Chu.",
    culturalHeritage:
      "Miếu Bà Chúa Xứ Núi Sam, rừng tràm Trà Sư, văn hóa Óc Eo Ba Thê, Hà Tiên thập cảnh và Vườn quốc gia Phú Quốc.",
    folkloreNotes:
      "Huyền thoại vùng Bảy Núi Thất Sơn, thi đàn Chiêu Anh Các xứ Hà Tiên và chuyện ngư dân giữ ngọc biển Phú Quốc.",
    craftAndDialect:
      "Làm nước mắm Phú Quốc thùng gỗ bời lời, dệt thổ cẩm Chăm Châu Giang, đường thốt nốt; giọng nói giao hòa Việt – Khmer – Chăm – Hoa.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Rừng tràm Trà Sư",
        lat: 10.574,
        lng: 105.052,
        summary: "Thảm bèo xanh mướt dưới tán rừng tràm ngập nước mùa lũ.",
      },
      {
        name: "Núi Sam · Châu Đốc",
        lat: 10.684,
        lng: 105.075,
        summary: "Ngọn núi thiêng nhìn ra cánh đồng biên giới Tịnh Biên.",
      },
      {
        name: "Đảo ngọc Phú Quốc",
        lat: 10.227,
        lng: 103.984,
        summary: "Hòn đảo lớn nhất Việt Nam giữa vịnh biển Tây Nam xanh thẳm.",
      },
    ],
  },
  "92": {
    elevationBand: "delta",
    terrainClimate:
      "Trung tâm đồng bằng sông Cửu Long bên bờ sông Hậu hiền hòa, kết nối miệt vườn Cần Thơ – Hậu Giang ra cửa biển Sóc Trăng.",
    culturalHeritage:
      "Chợ nổi Cái Răng, Bến Ninh Kiều, Nhà cổ Bình Thủy, Chùa Dơi – Chùa Đất Sét Sóc Trăng và khu bảo tồn Lung Ngọc Hoàng.",
    folkloreNotes:
      "Tiếng rao ghe hàng từ tinh mơ trên chợ nổi, câu ca 'Cần Thơ gạo trắng nước trong' và điệu múa Rô-băm cổ truyền.",
    craftAndDialect:
      "Làm hủ tiếu truyền thống, bánh pía Vũng Thơm, đan cần xé, làm cốm dẹp; giọng Tây Đô ngọt ấm đậm chất hào sảng phương Nam.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Chợ nổi Cái Răng",
        lat: 10.004,
        lng: 105.744,
        summary: "Khu chợ trên sông với cây bẹo treo sản vật đặc trưng miền Tây.",
      },
      {
        name: "Bến Ninh Kiều",
        lat: 10.034,
        lng: 105.788,
        summary: "Bến sông lịch sử nhìn sang cồn Ấu lộng gió chiều sông Hậu.",
      },
      {
        name: "Chùa Dơi Sóc Trăng",
        lat: 9.585,
        lng: 105.984,
        summary: "Ngôi chùa Khmer cổ kính rợp bóng cây cổ thụ trăm năm.",
      },
    ],
  },
  "96": {
    elevationBand: "coastal",
    terrainClimate:
      "Bán đảo tận cùng phương Nam nơi bãi bồi rừng đước lấn biển mỗi năm, nối rừng tràm U Minh Hạ ra đảo Hòn Khoai – Hòn Chuối.",
    culturalHeritage:
      "Mũi Cà Mau, Vườn quốc gia U Minh Hạ, Nhà công tử Bạc Liêu, Khu lưu niệm nhạc sĩ Cao Văn Lầu và Cánh đồng điện gió ven biển.",
    folkloreNotes:
      "Câu chuyện Bác Ba Phi tiếu lâm miệt rừng U Minh, bản Dạ cổ hoài lang vọng từ bến sông Bạc Liêu và ánh lửa giữ rừng đước.",
    craftAndDialect:
      "Gác kèo ong lấy mật rừng U Minh, làm tôm khô Rạch Gốc, muối Bạc Liêu; chất giọng Đất Mũi chân chất, đậm tình mở cõi.",
    archipelagoNote: null,
    landmarks: [
      {
        name: "Đất Mũi Cà Mau",
        lat: 8.603,
        lng: 104.725,
        summary: "Mũi đất cực Nam Tổ quốc nhìn ra cả Biển Đông lẫn biển Tây.",
      },
      {
        name: "Rừng U Minh Hạ",
        lat: 9.254,
        lng: 104.956,
        summary: "Rừng tràm trên đất than bùn gắn với nghề gác kèo ong truyền thống.",
      },
      {
        name: "Khu lưu niệm Cao Văn Lầu",
        lat: 9.286,
        lng: 105.719,
        summary: "Nơi ra đời bản Dạ cổ hoài lang đặt nền móng cho vọng cổ Nam Bộ.",
      },
    ],
  },
};

export const PROVINCE_GAZETTEER_CATALOG: readonly ProvinceGazetteerEntry[] =
  VIETNAM_PROVINCES.map((province) => {
    const region = getProvinceRegionCode(province.code);
    const detail = GAZETTEER_DETAILS_BY_CODE[province.code];
    if (!detail) {
      throw new Error(`Thiếu hồ sơ dư địa chí cho mã tỉnh ${province.code}`);
    }
    return {
      code: province.code,
      name: province.name,
      unitType: province.unitType,
      region,
      regionLabel: REGION_LABEL_BY_CODE[region],
      mergedFrom: province.mergedFrom,
      elevationBand: detail.elevationBand,
      terrainClimate: detail.terrainClimate,
      culturalHeritage: detail.culturalHeritage,
      folkloreNotes: detail.folkloreNotes,
      craftAndDialect: detail.craftAndDialect,
      archipelagoNote: detail.archipelagoNote,
      landmarks: detail.landmarks,
    };
  });

const PROVINCE_GAZETTEER_BY_CODE: Readonly<Record<string, ProvinceGazetteerEntry>> =
  Object.fromEntries(PROVINCE_GAZETTEER_CATALOG.map((entry) => [entry.code, entry]));

export function getProvinceGazetteer(code: string): ProvinceGazetteerEntry | undefined {
  return PROVINCE_GAZETTEER_BY_CODE[code];
}
