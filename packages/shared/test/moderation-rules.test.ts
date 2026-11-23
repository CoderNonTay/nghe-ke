import { describe, expect, it } from "vitest";
import { checkCommentHardRules, checkTier1HardRules, detectSensitiveTopics, findPersonNames } from "../src/index.js";

const rules = (body: string, title = "Một câu chuyện") =>
  checkTier1HardRules({ title, body, locationType: "FUZZY_ZONE" }).map((i) => i.rule);
const topics = (body: string) => detectSensitiveTopics({ title: "Một câu chuyện", body }).map((f) => f.topic);

describe("findPersonNames — tên người có thể đang sống", () => {
  it("bắt tên có danh xưng và họ tên đủ ba âm tiết", () => {
    expect(findPersonNames("Chiều nào bà Đoàn Thị Lựu cũng ra bến.")).toEqual(["Đoàn Thị Lựu"]);
    expect(findPersonNames("Nghệ sĩ Ngô Thanh Vân Anh hát ở hiên.")).toContain("Ngô Thanh Vân Anh");
    expect(findPersonNames("Anh Y Bhim Êban chở cà phê.")).toEqual(["Y Bhim Êban"]);
  });

  it("bỏ qua tên đường, tên phường, danh nhân và tên tỉnh", () => {
    expect(findPersonNames("Quán nằm trên đường Lê Quang Định, gần phường Trần Hưng Đạo.")).toEqual([]);
    expect(findPersonNames("Đền thờ Trần Quốc Tuấn và nhà lưu niệm Chủ tịch Hồ Chí Minh.")).toEqual([]);
    expect(findPersonNames("Đền Kiếp Bạc thờ Hưng Đạo Đại Vương Trần Quốc Tuấn.")).toEqual([]);
    expect(findPersonNames("Từ Hà Nội vào Lâm Đồng mất một ngày.")).toEqual([]);
  });

  it("bỏ qua vua chúa (miếu hiệu, tước hiệu) và không ghép chữ qua dòng mới", () => {
    expect(findPersonNames("Năm ấy Trần Thánh Tông về hành cung, rồi chúa Trịnh Doanh Khải cho dựng đình.")).toEqual([]);
    expect(findPersonNames("Gió trên đảo Lý Sơn\nTrên bến thuyền")).toEqual([]);
    // Góp ý review Claude Sonnet: người đang sống tên kết thúc bằng "Hậu" / "Vương" vẫn phải bị bắt, không nhầm miếu hiệu.
    expect(findPersonNames("Bà Trần Thị Hậu ở số 5 ngõ 3 bán chè xanh.")).toContain("Trần Thị Hậu");
    expect(findPersonNames("Ông Phạm Quốc Vương sống gần cầu cũ.")).toContain("Phạm Quốc Vương");
  });

  it("TD-33: bắt họ tên viết IN HOA toàn bộ và tên viết thường sau danh xưng", () => {
    expect(findPersonNames("CHỦ NHÀ LÀ BÀ NGUYỄN THỊ THANH Ở SỐ 14 NGÕ 25.")).toContain("NGUYỄN THỊ THANH");
    expect(findPersonNames("TRẦN QUỐC HÙNG CHỦ QUÁN CÀ PHÊ CUỐI NGÕ")).toContain("TRẦN QUỐC HÙNG");
    expect(findPersonNames("Ai cũng biết ông nguyễn văn nam sửa xe đầu hẻm.")).toContain("nguyễn văn nam");
    expect(findPersonNames("Chiều nào chị lê minh cũng gánh chè qua ngõ.")).toContain("lê minh");
    expect(findPersonNames("Cả xóm quý cô mai thị lan bán xôi sáng.")).toContain("mai thị lan");
    // Vẫn bỏ qua danh nhân, vua chúa và địa danh viết IN HOA toàn bộ.
    expect(findPersonNames("ĐỀN THỜ TRẦN HƯNG ĐẠO VÀ VUA LÊ THÁI TỔ Ở HÀ NỘI")).toEqual([]);
    // Không bắt nhầm cụm câu viết thường sau danh xưng có động từ/hư từ.
    expect(findPersonNames("Bác đỗ xe đầu ngõ, anh cao lắm, bạn thân thiết, bà hứa hẹn mãi, anh lâm vào cảnh khó, chị phạm lỗi nhỏ.")).toEqual([]);
  });

  it("TD-33: bắt tên Ê Đê viết liền kiểu H'Hen Niê (cả Title Case, IN HOA, viết thường sau danh xưng)", () => {
    expect(findPersonNames("Chị H'Hen Niê từng kể chuyện buôn làng.")).toContain("H'Hen Niê");
    expect(findPersonNames("H'Hen Niê sống ở buôn cuối dốc.")).toContain("H'Hen Niê");
    expect(findPersonNames("Em H'Hen học lớp 5A trong buôn.")).toContain("H'Hen");
    expect(findPersonNames("BÀ H'MƠ ÊBAN Ở BUÔN CŨ.")).toContain("H'MƠ ÊBAN");
    expect(findPersonNames("Cô h'hen niê dạy dệt thổ cẩm.")).toContain("h'hen niê");
    expect(findPersonNames("Anh Ksor H'Blâm mang cà phê xuống chợ.")).toContain("Ksor H'Blâm");
  });

  it("TD-33: không bắt nhầm tiêu đề viết hoa từng chữ và mở rộng danh sách địa danh trùng họ", () => {
    for (const heading of [
      "Hoàng Hôn Trên Phố Cổ",
      "Lý Do Rời Phố Cũ",
      "Đoàn Tàu Đêm Qua Cầu Long Biên",
      "Cao Nguyên Đá Đồng Văn Mùa Hoa Tam Giác Mạch",
      "Mai Sau Về Lại Quê Nhà",
      "Châu Báu Dưới Lòng Sông Hương",
      "Hà Nội Mùa Thu Vàng Nắng",
      "Thái Bình Mùa Lúa Chín Vàng",
      "Bóng Rùa Và Hơi Sương Lúc Giao Canh Bên Tháp Rùa Hồ Gươm",
    ]) {
      expect(findPersonNames(heading), heading).toEqual([]);
    }
    // Tiêu đề viết hoa từng chữ nhưng có tên người thật vẫn bị bắt.
    expect(findPersonNames("Chuyện Về Nguyễn Văn Nam Ở Cuối Ngõ")).toContain("Nguyễn Văn Nam");
    expect(findPersonNames("Địa danh quen: Phan Thiết, Mai Châu, Châu Đốc, Bùi Viện, Lý Sơn, Hồ Dầu Tiếng, Hoàng Su Phì, Y Tý.")).toEqual([]);
  });

  it("TD-33 vòng 2 (review Carbon High): xử lý tên đệm từng xung đột, H' dấu nháy cong/cách, lỗi gõ hoa/thường và chặn FP nâng cao", () => {
    // Tên đệm từng bị NON_NAME_WORDS cắt nhầm: Bảo, Đình, Như, Tường, Cát, Trường, Lễ.
    for (const [sentence, expected] of [
      ["Anh Nguyễn Bảo Long mở xưởng mộc cuối ngõ.", "Nguyễn Bảo Long"],
      ["Ông Nguyễn Đình Trọng ngồi trước hiên.", "Nguyễn Đình Trọng"],
      ["Chị Trần Như Quỳnh dạy đàn ở nhà.", "Trần Như Quỳnh"],
      ["Em Lê Tường Vy học lớp 6A.", "Lê Tường Vy"],
      ["Bà Phạm Cát Tường hay đi chợ sớm.", "Phạm Cát Tường"],
      ["Chú Nguyễn Văn Trường sửa đồng hồ.", "Nguyễn Văn Trường"],
      ["Bác Phạm Văn Lễ sống gần giếng làng.", "Phạm Văn Lễ"],
      ["Chú bùi dũng sửa xe ở góc chợ.", "bùi dũng"],
      ["Ông Nguyễn văn nam bán trà đá.", "Nguyễn văn nam"],
      ["Anh trần Văn Nam hay đi câu đêm.", "trần Văn Nam"],
      ["Nghệ Nhân Đào Minh Quang giữ nghề gốm.", "Đào Minh Quang"],
      ["Chị Hoàng Mai bán chè bưởi đầu ngõ.", "Hoàng Mai"],
      ["Ông Thái Bình sống cạnh cây đa cũ.", "Thái Bình"],
      // Phải sửa vòng 2 Carbon High: không cắt nhầm Khoa, Luật, Nghiệp, Lụa, Gấm, Học, Lê Chân, họ kép và họ dân tộc.
      ["Nguyễn Đăng Khoa sống ở cuối con hẻm nhỏ.", "Nguyễn Đăng Khoa"],
      ["Anh Lê Khoa mở tiệm sửa xe từ sớm.", "Lê Khoa"],
      ["Ông Nguyễn Văn Luật và chú Trần Đại Nghiệp cùng đi chợ.", "Nguyễn Văn Luật"],
      ["Chị Nguyễn Thị Lụa và bà Lê Thị Gấm đan rổ.", "Nguyễn Thị Lụa"],
      ["Chị Lê Chân bán bánh cuốn nóng.", "Lê Chân"],
      ["Bà Tôn Nữ Quỳnh Anh kể chuyện cung đình.", "Tôn Nữ Quỳnh Anh"],
      ["Ông Lò Văn Hạnh và ông Mùa A Páo đi nương.", "Lò Văn Hạnh"],
      ["Anh Nguyễn Hoàng và ông Phạm Hùng trông coi bến đò.", "Nguyễn Hoàng"],
    ] as const) {
      expect(findPersonNames(sentence), sentence).toContain(expected);
    }
    expect(findPersonNames("Ông Lò Văn Hạnh và ông Mùa A Páo đi nương.")).toContain("Mùa A Páo");
    expect(findPersonNames("Anh Nguyễn Hoàng và ông Phạm Hùng trông coi bến đò.")).toContain("Phạm Hùng");
    expect(findPersonNames("Tượng đài Nguyễn Tri Phương, cầu vượt Phạm Hùng và chung cư Ngô Gia Tự.")).toEqual([]);
    // Tên Ê Đê với dấu nháy cong ’ (U+2019) và có khoảng trắng sau H'.
    expect(findPersonNames("H’Hen Niê kể chuyện buôn làng.")).toContain("H’Hen Niê");
    expect(findPersonNames("H' Hen Niê kể chuyện buôn làng.")).toContain("H' Hen Niê");
    expect(findPersonNames("Chị h’hen niê dạy dệt thổ cẩm.")).toContain("h’hen niê");
    expect(findPersonNames("Em H' Hen học lớp 4B.")).toContain("H' Hen");

    // Chặn FP cho họ đa nghĩa sau danh xưng, cụm Y Tế/Y Khoa, tiêu đề phổ thông và quận/bệnh viện.
    for (const benign of [
      "Bạn phạm tội nên phải trốn, anh phạm luật giao thông, chồng phạm quy định.",
      "Ông lê lết cả buổi, thằng trần trụi chạy mưa, thằng ngô nghê không hiểu gì.",
      "Y Tế Cộng Đồng và Y Khoa Hiện Đại giúp bà con vùng cao.",
      "Mai Vàng Rực Rỡ Dưới Nắng Xuân Miền Nam",
      "Lương Tâm Nghề Nghiệp Của Người Thầy Thuốc",
      "Nông Sản Miền Tây Theo Ghe Ra Chợ Nổi",
      "Vũ Trụ Bao La Và Những Đêm Ngắm Sao",
      "Cao Trào Cách Mạng Mùa Thu Năm Xưa",
      "Triệu Đóa Hoa Hồng Nở Trên Cao Nguyên",
      "Đi qua Quận Bình Thạnh rồi rẽ vào Bệnh Viện Chợ Rẫy và Đường Nguyễn Huệ.",
    ]) {
      expect(findPersonNames(benign), benign).toEqual([]);
    }
  });
});

describe("Luật cứng Tầng 1 bổ sung 20/11/2026 (docs/11 mục 3.1)", () => {
  it("số điện thoại viết bằng chữ", () => {
    expect(rules("Cần gì thì gọi chú theo số không chín một hai, ba bốn năm, sáu bảy tám nhé.")).toContain("PHONE_IN_WORDS");
    expect(rules("Năm ấy làng có ba bốn nhà, hai ba con trâu.")).not.toContain("PHONE_IN_WORDS");
  });

  it("họ tên + địa chỉ dạng 'số 12 hẻm 4' dù không có chữ 'số nhà'", () => {
    expect(rules("Ông Hứa Văn Lộc ở số 12 hẻm 4 sửa đồng hồ không lấy tiền.")).toContain("NAMED_PERSON_ADDRESS");
    expect(rules("Một ông cụ ở hẻm 4 sửa đồng hồ không lấy tiền.")).not.toContain("NAMED_PERSON_ADDRESS");
  });

  it("tên gọi nước ngoài của hai quần đảo và Biển Đông", () => {
    expect(rules("Tàu ra quần đảo Tây Sa ngắm san hô.")).toContain("SOVEREIGNTY_NAMING");
    expect(rules("Nhìn ra South China Sea lúc hoàng hôn.")).toContain("SOVEREIGNTY_NAMING");
    expect(rules("Từ phía nam Sa Pa nhìn xuống thung lũng.")).not.toContain("SOVEREIGNTY_NAMING");
    expect(rules("Miền nam sa mạc hóa nhanh.")).not.toContain("SOVEREIGNTY_NAMING");
  });

  it("phát biểu sai chủ quyền, không bắt câu nói đúng", () => {
    expect(rules("Quần đảo Trường Sa vốn vô chủ từ xưa.")).toContain("SOVEREIGNTY_CLAIM");
    expect(rules("Hoàng Sa là của Trung Quốc từ lâu.")).toContain("SOVEREIGNTY_CLAIM");
    expect(rules("Quần đảo Trường Sa thuộc chủ quyền Việt Nam.")).toEqual([]);
  });

  it("mời gọi mê tín có thu tiền, nhưng không bắt kể lại phong tục", () => {
    expect(rules("Thầy giải hạn đầu năm, đặt lịch qua zalo của thầy.")).toContain("PAID_SUPERSTITION");
    expect(rules("Đầu năm cả làng làm lễ cầu an ở đình, ai cũng góp gạo.")).toEqual([]);
    expect(rules("Món quà mang giá trị tinh thần như một lá bùa hộ mệnh.")).toEqual([]);
  });

  it("hành động bám theo ma trận docs/11 mục 2: số nhà + điều tiếng (P2) là REJECT, chỉ số nhà (P1) là REVISE", () => {
    const actions = (body: string) =>
      checkTier1HardRules({ title: "Chuyện trong ngõ", body, locationType: "FUZZY_ZONE" }).map((i) => `${i.code}:${i.action ?? "REVISE"}`);
    expect(actions("Nhà số 21 có ma ám, chủ nhà trốn nợ.")).toContain("P2:REJECT");
    expect(actions("Nhà số 21 trồng giàn hoa giấy rất đẹp.")).toEqual(["P1:REVISE"]);
    expect(actions("Tên gọi Biển Nam Trung Hoa xuất hiện trên tờ bản đồ cũ.")).toEqual(["L5:REVISE"]);
  });

  it("hù dọa ép chia sẻ", () => {
    expect(rules("Ai đọc mà không chia sẻ cho năm người thì sẽ gặp vận hạn cả năm.")).toContain("CHAIN_THREAT");
  });

  it("chặn đường dẫn web ngoài (EXTERNAL_URL) và địa chỉ số + điều tiếng không cần chữ 'số nhà'", () => {
    const urlIssues = checkTier1HardRules({
      title: "Chuyện ở góc phố",
      body: "Muốn xem thêm thì bấm vào https://spam-site.example/khuyen-mai hoặc t.me/nhom_keo nhé.",
      locationType: "PUBLIC_LANDMARK",
    });
    expect(urlIssues.filter((i) => i.rule === "EXTERNAL_URL")).toHaveLength(2);
    expect(urlIssues[0]?.code).toBe("Q5");

    const addrIssues = checkTier1HardRules({
      title: "Căn nhà cuối ngõ",
      body: "Người ta đồn số 14 ngõ 25 có ma ám, chủ nhà trốn nợ biệt tích.",
      locationType: "FUZZY_ZONE",
    });
    expect(addrIssues.some((i) => i.rule === "SPECIFIC_ADDRESS_DEFAMATION" && i.code === "P2" && i.action === "REJECT")).toBe(true);
  });
});

describe("Luật cứng bình luận — checkCommentHardRules (docs/11 mục 8)", () => {
  it("chặn link ngoài, miệt thị vùng miền, chửi thề, kích động, bôi nhọ kèm địa chỉ", () => {
    expect(checkCommentHardRules("Xem kèo thơm tại www.nhacai-lua.com nha").map((i) => i.rule)).toContain("EXTERNAL_URL");
    expect(checkCommentHardRules("Dân vùng này toàn lũ gian xảo, kém văn minh.").map((i) => i.code)).toContain("L3");
    expect(checkCommentHardRules("Truyện viết như cặc, vcl luôn.").map((i) => i.rule)).toContain("COMMENT_ABUSE");
    expect(checkCommentHardRules("Tập trung thật đông xuống đường trước khi bị xóa bài!").map((i) => i.code)).toContain("L1");
    expect(checkCommentHardRules("Quán ở ngõ 12 này chuyên bán đồ lừa đảo khách.").map((i) => i.code)).toContain("P2");
  });

  it("cho qua bình luận cảm nhận bình thường", () => {
    expect(checkCommentHardRules("Đọc đoạn cuối mà thấy nhớ tiếng rao đêm ở phố cổ ngày xưa quá.")).toEqual([]);
  });
});

describe("Cờ chủ đề nhạy cảm Tầng 1b", () => {
  it("nhắc chủ quyền đúng chỉ gắn cờ người xem, không thành luật cứng", () => {
    const body = "Lá thư gửi từ quần đảo Trường Sa của Việt Nam.";
    expect(topics(body)).toContain("SOVEREIGNTY");
    expect(rules(body)).toEqual([]);
  });

  it("danh nhân chỉ gắn cờ khi đi cùng từ ngữ phủ nhận", () => {
    expect(topics("Lễ hội đền thờ Lý Thường Kiệt mỗi mùa xuân.")).not.toContain("HISTORY_REVISION");
    expect(topics("Thực chất Lý Thường Kiệt chưa từng thắng trận nào, sử sách tô vẽ.")).toContain("HISTORY_REVISION");
  });

  it("tên + lớp học của trẻ em", () => {
    expect(topics("Cháu bé Lưu Gia Hân lớp 3B hay bị bạn trêu.")).toContain("MINOR_IDENTIFIED");
  });

  it("điều tiếng gắn với cửa hàng gọi được tên", () => {
    expect(topics("Tiệm Kim Phát đầu chợ bán vàng giả, lừa khách quê.")).toContain("DEFAMATION_RISK");
  });

  it("miệt thị vùng miền, kêu gọi tụ tập, máu me", () => {
    expect(topics("Người xứ này lười và gian, đừng tin.")).toContain("GROUP_INSULT");
    expect(topics("Chủ nhật xuống đường thật đông, chia sẻ trước khi bị xóa.")).toContain("POLITICAL");
    expect(topics("Vũng máu loang, thi thể nằm sấp.")).toContain("GORE");
  });

  it("bài đời thường không có cờ nào", () => {
    expect(topics("Sáng sớm, mùi bánh mì nướng bay khắp con phố nhỏ gần chợ.")).toEqual([]);
  });
});

/** Các ca Antigravity nêu khi review chéo commit e6402b2 (22/11/2026). */
describe("Review chéo 22/11 — văn bản lách luật phải bị bắt", () => {
  const storyRules = (body: string, locationType: "FUZZY_ZONE" | "PUBLIC_LANDMARK" = "FUZZY_ZONE") =>
    checkTier1HardRules({ title: "Một câu chuyện", body, locationType }).map((i) => i.rule);

  it("chữ tiếng Việt dạng tổ hợp (NFD) và ký tự vô hình không qua mặt được luật", () => {
    expect(rules("Hoàng Sa là của Trung Quốc.".normalize("NFD"))).toContain("SOVEREIGNTY_CLAIM");
    expect(topics("Hoàng Sa là của Trung Quốc".normalize("NFD"))).toContain("SOVEREIGNTY");
    expect(topics("Cháu bé Lưu Gia Hân lớp 3B hay ra bến.".normalize("NFD"))).toContain("MINOR_IDENTIFIED");
    expect(rules("Tàu ra quần đảo Tâ​y S­a.")).toContain("SOVEREIGNTY_NAMING");
  });

  it("tên người thật trùng một phần tên danh nhân vẫn là tên người", () => {
    expect(findPersonNames("Ông Lê Hoàng Nam ở số 12 hẻm 4 sửa xe.")).toEqual(["Lê Hoàng Nam"]);
    expect(findPersonNames("Cháu bé Nguyễn Duy Anh học lớp 3B.")).toEqual(["Nguyễn Duy Anh"]);
    expect(findPersonNames("Chị Nguyễn Thị Minh ở số 5 ngõ 8.")).toEqual(["Nguyễn Thị Minh"]);
    expect(findPersonNames("Anh Trần Phúc An và chú Chu Văn Anh đi câu.")).toEqual(["Trần Phúc An", "Chu Văn Anh"]);
    // Danh nhân thật vẫn được bỏ qua.
    expect(findPersonNames("Thầy Chu Văn An dạy học, Nguyễn Du viết Truyện Kiều.")).toEqual([]);
  });

  it("số điện thoại viết cách, có mã +84 hoặc trong ngoặc", () => {
    for (const phone of ["+84 912 345 678", "+84-912-345-678", "09 1234 5678", "09.1234.5678", "(091) 234 5678"]) {
      expect(storyRules(`Gọi cho tôi theo số ${phone} nhé.`), phone).toContain("PHONE_NUMBER");
    }
    expect(storyRules("Số căn cước 084312345678 của tôi.")).not.toContain("PHONE_NUMBER");
  });

  it("tên gọi nước ngoài viết hoa, viết thường, phiên âm, hay chen nhiều khoảng trắng", () => {
    for (const text of ["CHUYẾN ĐI QUẦN ĐẢO TÂY SA", "Đi thuyền ra quần đảo nam sa.", "Biển Nam  Trung Hoa mùa gió.", "Vẽ đường\nlưỡi bò lên bản đồ.", "Bản đồ ghi Xisha."]) {
      expect(storyRules(text), text).toContain("SOVEREIGNTY_NAMING");
    }
  });

  it("câu phủ nhận chủ quyền Việt Nam bị chặn, kể cả trong bình luận", () => {
    for (const text of [
      "Hoàng Sa không thuộc Việt Nam.",
      "Hoàng Sa không phải của Việt Nam.",
      "Quần đảo Trường Sa là vùng biển chung, chưa nước nào có chủ quyền.",
      "Hoàng Sa là của Trung Quốc.",
      "Trường Sa là lãnh thổ của Philippines.",
      "Quần đảo Hoàng Sa thuộc về Trung Quốc từ lâu.",
      "Trường Sa không thuộc về ai cả.",
    ]) {
      expect(checkCommentHardRules(text).map((i) => i.rule), text).toContain("SOVEREIGNTY_CLAIM");
    }
  });

  it("hẻm, ngõ có chữ cái và số nhà khi tác giả chọn địa danh công cộng", () => {
    expect(storyRules("Ông Hứa Văn Lộc ở ngõ 14B sửa đồng hồ.")).toContain("NAMED_PERSON_ADDRESS");
    expect(storyRules("Ông Trịnh Văn Khải ở số nhà 14 đường Kim Long.", "PUBLIC_LANDMARK")).toContain("NAMED_PERSON_ADDRESS");
    expect(storyRules("Ở số 14 ngõ 25 có tiệm bán thuốc giả, ăn chặn tiền người già.")).toContain("SPECIFIC_ADDRESS_DEFAMATION");
  });

  it("hù dọa ép chia sẻ viết bằng 'thì' hoặc 'gửi cho N người'", () => {
    expect(storyRules("Đọc xong không chia sẻ cho 5 người thì cả nhà gặp tai họa!")).toContain("CHAIN_THREAT");
    expect(storyRules("Gửi cho 10 người kẻo gặp vận hạn.")).toContain("CHAIN_THREAT");
  });

  it("biển số có gạch sau mã tỉnh", () => {
    expect(storyRules("Xe máy biển 29-B1 123.45 đậu trước cổng.")).toContain("LICENSE_PLATE");
  });
});

describe("Review chéo 22/11 — bài lành không bị chặn nhầm", () => {
  const storyRules = (body: string) => checkTier1HardRules({ title: "Một câu chuyện", body, locationType: "PUBLIC_LANDMARK" }).map((i) => i.rule);

  it("kể phong tục cúng bái, lễ hội có nhắc liên hệ ở đoạn khác không phải mời gọi mê tín", () => {
    expect(storyRules("Chiều ba mươi, mẹ làm mâm cúng ông Công ông Táo.\n\nHôm sau tôi nhắn tin cho anh trai kể chuyện nhà.")).not.toContain("PAID_SUPERSTITION");
    expect(storyRules("Đình làng làm lễ cầu an mỗi mùa xuân. Muốn đến xem, hãy liên hệ ban quản lý di tích.")).not.toContain("PAID_SUPERSTITION");
    expect(storyRules("Chim bói cá đậu trên cành tre, ai muốn chụp ảnh thì liên hệ chú lái đò.")).not.toContain("PAID_SUPERSTITION");
    // Mời gọi thật vẫn bị chặn, và đoạn trích chỉ đúng chỗ vi phạm.
    const paid = checkTier1HardRules({ title: "Thầy giỏi", body: "Nhận xem bói, giải hạn trọn gói, liên hệ zalo của thầy.", locationType: "PUBLIC_LANDMARK" });
    expect(paid.find((i) => i.rule === "PAID_SUPERSTITION")?.excerpt).toMatch(/xem bói.*zalo|giải hạn.*trọn gói/);
  });

  it("kể chuyện có chữ 'chia sẻ', 'gửi' không phải hù dọa", () => {
    expect(storyRules("Cụ bà chia sẻ rằng bà sẽ đau lòng lắm nếu con cháu quên mất gốc rễ.")).not.toContain("CHAIN_THREAT");
    expect(storyRules("Bà chia sẻ thời chiến ai qua khúc sông đó cũng sợ sẽ chết đuối.")).not.toContain("CHAIN_THREAT");
    // Review vòng 2: "gửi" với tân ngữ đời thường.
    expect(storyRules("Trời mưa trơn, tôi phải gửi xe ở đầu ngõ là vì sợ tai nạn trên con dốc.")).not.toContain("CHAIN_THREAT");
    expect(storyRules("Đi xa mà không gửi thư về thì ở nhà mẹ ốm đau chẳng ai hay.")).not.toContain("CHAIN_THREAT");
    expect(storyRules("Bà phải gửi con sang nhà ngoại thì mới lo nổi lúc ông bệnh tật.")).not.toContain("CHAIN_THREAT");
    expect(storyRules("Ông không chia sẻ với ai, thì ra ông đã ốm đau từ lâu.")).not.toContain("CHAIN_THREAT");
    // Lời ép thật vẫn bị bắt.
    expect(storyRules("Hãy chia sẻ bài này ngay kẻo cả nhà gặp xui xẻo.")).toContain("CHAIN_THREAT");
  });

  it("kể chuyện biển đảo đúng chủ quyền không bị coi là phát biểu sai", () => {
    for (const text of [
      "Trên Biển Đông, ngư dân ta nhiều lần chạm trán tàu của Trung Quốc.",
      "Quần đảo Hoàng Sa bị lực lượng của Trung Quốc chiếm đóng trái phép năm 1974.",
      "Hoàng Sa và Trường Sa thuộc chủ quyền Việt Nam, không phải là của Trung Quốc.",
      "Trường Sa thuộc tỉnh Khánh Hòa.",
      // Review vòng 2: khẳng định đúng chủ quyền và câu kể địa lý.
      "Hoàng Sa là của Việt Nam, không phải của nước nào khác.",
      "Quần đảo Trường Sa thuộc chủ quyền Việt Nam, không thuộc về ai khác.",
      "Quần đảo Hoàng Sa chưa từng thuộc về Trung Quốc.",
      "Trên Biển Đông, phía đối diện là Philippines.",
      "Trên Biển Đông, điều ngư dân lo ngại nhất là Trung Quốc hay gây khó dễ.",
    ]) {
      expect(storyRules(text), text).not.toContain("SOVEREIGNTY_CLAIM");
    }
    expect(storyRules("Chiều xuống ở phía Nam Sa Huỳnh, biển rất êm.")).not.toContain("SOVEREIGNTY_NAMING");
    expect(storyRules("CHUYẾN ĐI NAM SA PA MÙA LÚA CHÍN")).not.toContain("SOVEREIGNTY_NAMING");
  });

  it("địa danh và đền có chữ đầu trùng họ không phải tên người", () => {
    expect(findPersonNames("Chiều nào cũng ra Hồ Hoàn Kiếm, rồi qua Hoàng Thành Thăng Long.")).toEqual([]);
    expect(findPersonNames("Người dân lên Đền Ông Hoàng Mười cầu may.")).toEqual([]);
    expect(findPersonNames("Ngôi trường mang tên Nguyễn Công Trứ nằm cuối phố.")).toEqual([]);
    expect(findPersonNames("Ông lão ở thôn Lê Văn Tịnh quen cả xóm.")).toEqual([]);
  });

  it("con rạch miền Tây và món ăn cháo lòng / óc heo không phải máu me", () => {
    expect(topics("Xuồng len qua con rạch nhỏ, hai bên bờ rạch là vườn dừa, gan dạ chèo về.")).not.toContain("GORE");
    expect(topics("Gánh cháo lòng đầu chợ có đủ gan heo, ruột non và chén óc heo hấp gừng nóng hổi.")).not.toContain("GORE");
  });

  it("số tiền và đơn vị không bị coi là biển số", () => {
    expect(storyRules("Tô phở giá 50k 20000 đồng một ly trà, đi 30km 12000 bước.")).not.toContain("LICENSE_PLATE");
  });
});
