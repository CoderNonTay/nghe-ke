"use client";

// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { CompassSvg, FlameSvg, MapPinSvg, ShieldLockSvg } from "./LandingIcons";
import { LANDING_METRICS, THREE_STORY_PILLARS } from "./nghe-ke-landing-data";

export function LandingBentoPrivacy() {
  return (
    <section aria-label="Quyền riêng tư và cơ chế mở khóa kép" className="nk-bento-section">
      <div className="nk-section-head">
        <p className="nk-section-eyebrow">CAM KẾT AN TOÀN &amp; MỞ KHÓA KÉP</p>
        <h2 className="nk-section-h2">Tôn trọng không gian sống, minh bạch từng bước chân</h2>
        <p className="nk-section-sub">
          Mọi câu chuyện gắn địa điểm đều đi qua vùng mờ bảo vệ cư dân và không theo dõi lộ trình
          người đọc.
        </p>
      </div>

      {/* Hàng 1: Bất đối xứng 7:5 */}
      <div className="nk-bento-row nk-bento-row-7-5">
        <article className="nk-bento-card is-fuzzy">
          <div className="nk-bento-copy">
            <p className="nk-bento-kicker">
              <ShieldLockSvg size={15} />
              <span>BẢO VỆ TỌA ĐỘ GỐC</span>
            </p>
            <h3 className="nk-bento-h3">
              Vùng mờ {LANDING_METRICS.fuzzyMinM}–{LANDING_METRICS.fuzzyMaxM}m (Fuzzy Pinning)
            </h3>
            <p className="nk-bento-body">
              Tọa độ gốc luôn được khóa kín trên máy chủ. Bản đồ chỉ hiển thị vòng tròn vùng mờ bán
              kính {LANDING_METRICS.fuzzyMinM}–{LANDING_METRICS.fuzzyMaxM}m và tự động xóa sạch
              EXIF/GPS khỏi mọi hình ảnh tải lên.
            </p>
          </div>

          <div aria-hidden="true" className="nk-fuzzy-vignette">
            <svg aria-hidden="true" className="nk-fuzzy-svg" fill="none" viewBox="0 0 220 140">
              <circle
                cx="110"
                cy="70"
                fill="currentColor"
                fillOpacity="0.06"
                r="58"
                stroke="currentColor"
                strokeDasharray="4 4"
                strokeOpacity="0.45"
                strokeWidth="1.4"
              />
              <circle
                cx="110"
                cy="70"
                fill="currentColor"
                fillOpacity="0.1"
                r="34"
                stroke="currentColor"
                strokeOpacity="0.28"
              />
              <circle cx="96" cy="62" fill="currentColor" r="5" />
              <text
                fill="currentColor"
                fontSize="10"
                fontWeight="600"
                opacity="0.78"
                textAnchor="middle"
                x="110"
                y="116"
              >
                Vùng mờ {LANDING_METRICS.fuzzyMinM}–{LANDING_METRICS.fuzzyMaxM}m
              </text>
            </svg>
          </div>
        </article>

        <article className="nk-bento-card is-gps">
          <div className="nk-bento-copy">
            <p className="nk-bento-kicker">
              <CompassSvg size={15} />
              <span>KHÔNG THEO DÕI NỀN</span>
            </p>
            <h3 className="nk-bento-h3">Không lưu lịch sử GPS nền</h3>
            <p className="nk-bento-body">
              Ứng dụng chỉ kiểm tra vị trí khi bạn bấm quét mở khóa thực địa và chỉ giữ duy nhất 1
              mốc quét gần nhất — không lưu nhật ký di chuyển.
            </p>
          </div>

          <div className="nk-gps-pill-board">
            <div className="nk-gps-status-line">
              <span aria-hidden="true" className="nk-gps-dot" />
              <span>Chỉ 1 mốc quét gần nhất</span>
            </div>
            <p className="nk-gps-sub">Tắt GPS vẫn đọc thử 20% &amp; mở bằng Đốm Lửa.</p>
          </div>
        </article>
      </div>

      {/* Hàng 2: Bất đối xứng 5:7 */}
      <div className="nk-bento-row nk-bento-row-5-7">
        <article className="nk-bento-card is-free">
          <div className="nk-bento-copy">
            <p className="nk-bento-kicker">
              <FlameSvg size={15} />
              <span>KHÔNG QUẢNG CÁO · KHÔNG TIỀN THẬT</span>
            </p>
            <h3 className="nk-bento-h3">Phase 1A hoàn toàn miễn phí 0đ</h3>
            <p className="nk-bento-body">
              Đến tận nơi mở khóa 0đ, hoặc dùng {LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa nhận
              miễn phí qua đọc truyện và điểm danh hằng ngày.
            </p>
          </div>

          <div className="nk-free-meter">
            <div className="nk-free-stat">
              <strong>0đ</strong>
              <span>Thực địa</span>
            </div>
            <div aria-hidden="true" className="nk-free-divider" />
            <div className="nk-free-stat">
              <strong>{LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa</strong>
              <span>Mở từ xa</span>
            </div>
          </div>
        </article>

        <article className="nk-bento-card is-provinces">
          <div className="nk-bento-copy">
            <p className="nk-bento-kicker">
              <MapPinSvg size={15} />
              <span>TOÀN CẢNH ĐẤT VIỆT</span>
            </p>
            <h3 className="nk-bento-h3">
              {LANDING_METRICS.provincesCount} Tỉnh/Thành &amp; Hoàng Sa – Trường Sa
            </h3>
            <p className="nk-bento-body">
              Chuẩn hóa theo {LANDING_METRICS.provincesCount} tỉnh/thành phố mới (hỗ trợ tìm tên cũ),
              gắn trọn vẹn Quần đảo Hoàng Sa &amp; Quần đảo Trường Sa cùng cả 3 mạch truyện:
            </p>
          </div>

          <div className="nk-bento-pillars">
            {THREE_STORY_PILLARS.map((pillar) => (
              <div className="nk-bento-pillar-item" key={pillar.id}>
                <strong>{pillar.label}</strong>
                <span>{pillar.note}</span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
