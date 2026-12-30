"use client";

import type { LocationType, OriginDeclaration, StoryCategory } from "@nghe-ke/shared";
import { BUSINESS_RULES, countWords, VIETNAM_PROVINCES } from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useMemo, useState } from "react";
import { CheckSealIcon, ChevronDownIcon, ChevronUpIcon, QuillIcon } from "../demo/DemoIcons";
import {
  type CreateStoryResponse,
  DemoApiError,
  requestDemoStoryAssist,
} from "../demo/demo-api";
import {
  DEMO_SAMPLE_STORY_DRAFT,
  formatProvinceDisplay,
  ORIGIN_LABELS,
  PROVINCE_BY_CODE,
} from "../demo/demo-data";
import type { StoryAssistMode, StoryAssistResponse } from "../demo/demo-story-assist-types";
import { RegionalSealGlyph } from "./data/RegionalSealGlyphs";
import { resolveStoryArtwork } from "./data/story-artwork";
import {
  CHRONICLE_CANONICAL_CATEGORIES,
  type ChronicleComposeViewProps,
} from "./types";

interface Tier1IssueItem {
  readonly message?: string;
}

type VisibilityChoice = "fuzzy" | "public";

function toLocationType(choice: VisibilityChoice): LocationType {
  return choice === "public" ? "PUBLIC_LANDMARK" : "FUZZY_ZONE";
}

function fromLocationType(loc: LocationType): VisibilityChoice {
  return loc === "PUBLIC_LANDMARK" ? "public" : "fuzzy";
}

export function ChronicleComposeView({
  isAuthenticated,
  defaultProvinceCode,
  onSubmitStory,
  onDoneGoMap,
}: ChronicleComposeViewProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<StoryCategory>("LEGEND_MYSTERY");
  const [originDeclaration, setOriginDeclaration] = useState<OriginDeclaration>("ORAL_FOLKLORE");
  const [sourceNote, setSourceNote] = useState("");
  const [visibilityChoice, setVisibilityChoice] = useState<VisibilityChoice>("fuzzy");
  const [provinceCode, setProvinceCode] = useState<string>(defaultProvinceCode || "01");
  const [wardDisplayName, setWardDisplayName] = useState("Phường Hoàn Kiếm");
  const [placeLabel, setPlaceLabel] = useState("");
  const [bodyContent, setBodyContent] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationTips, setValidationTips] = useState<readonly Tier1IssueItem[]>([]);
  const [createdResult, setCreatedResult] = useState<CreateStoryResponse | null>(null);

  const [assistOpenMobile, setAssistOpenMobile] = useState(true);
  const [assistLoadingMode, setAssistLoadingMode] = useState<StoryAssistMode | null>(null);
  const [assistError, setAssistError] = useState<string | null>(null);
  const [assistResult, setAssistResult] = useState<StoryAssistResponse | null>(null);
  const [previousBodyBackup, setPreviousBodyBackup] = useState<string | null>(null);

  const wordCount = useMemo(() => countWords(bodyContent), [bodyContent]);
  const isOverMaxWords = wordCount > BUSINESS_RULES.STORY_MAX_WORDS;
  const meetsWordRange =
    wordCount >= BUSINESS_RULES.STORY_MIN_WORDS && wordCount <= BUSINESS_RULES.STORY_MAX_WORDS;
  const wordRatio = Math.min(1, wordCount / Math.max(1, BUSINESS_RULES.STORY_MIN_WORDS));
  const requiresSourceNote = originDeclaration === "REAL_HISTORICAL";

  const previewArtwork = useMemo(
    () =>
      resolveStoryArtwork({
        title,
        place_label: placeLabel,
        ward_display_name: wardDisplayName,
        province_code: provinceCode,
        category,
      }),
    [title, placeLabel, wardDisplayName, provinceCode, category],
  );

  const fillSampleDraft = () => {
    setTitle(DEMO_SAMPLE_STORY_DRAFT.title);
    setCategory(DEMO_SAMPLE_STORY_DRAFT.category);
    setOriginDeclaration(DEMO_SAMPLE_STORY_DRAFT.originDeclaration);
    setSourceNote(DEMO_SAMPLE_STORY_DRAFT.sourceNote);
    setVisibilityChoice(fromLocationType(DEMO_SAMPLE_STORY_DRAFT.locationType));
    setProvinceCode(DEMO_SAMPLE_STORY_DRAFT.provinceCode);
    setWardDisplayName(DEMO_SAMPLE_STORY_DRAFT.wardDisplayName);
    setPlaceLabel(DEMO_SAMPLE_STORY_DRAFT.placeLabel);
    setBodyContent(DEMO_SAMPLE_STORY_DRAFT.bodyContent);
    setErrorMessage(null);
    setValidationTips([]);
    setCreatedResult(null);
    setAssistError(null);
    setAssistResult(null);
    setPreviousBodyBackup(null);
  };

  const resetForm = () => {
    setTitle("");
    setSourceNote("");
    setPlaceLabel("");
    setBodyContent("");
    setErrorMessage(null);
    setValidationTips([]);
    setCreatedResult(null);
    setAssistError(null);
    setAssistResult(null);
    setPreviousBodyBackup(null);
  };

  const handleRunStoryAssist = async (mode: StoryAssistMode) => {
    setAssistError(null);
    const trimmedDraft = bodyContent.trim();
    if (trimmedDraft.length < 12) {
      setAssistError(
        "Hãy viết vài ý thô hoặc một đoạn nháp (tối thiểu 12 ký tự) để trợ lý biên tập đúng chi tiết của bạn.",
      );
      return;
    }

    setAssistLoadingMode(mode);
    try {
      const response = await requestDemoStoryAssist({
        mode,
        title: title.trim(),
        category,
        originDeclaration,
        provinceCode,
        wardDisplayName: wardDisplayName.trim(),
        placeLabel: placeLabel.trim(),
        sourceNote: sourceNote.trim() || undefined,
        draftText: trimmedDraft,
      });
      setAssistResult(response);
    } catch (err) {
      if (err instanceof DemoApiError) {
        setAssistError(err.message);
      } else {
        setAssistError("Trợ lý biên tập tạm thời chưa phản hồi. Bạn hãy thử lại sau giây lát.");
      }
    } finally {
      setAssistLoadingMode(null);
    }
  };

  const handleApplyAssistedText = (nextBody: string) => {
    if (!nextBody.trim()) return;
    setPreviousBodyBackup(bodyContent);
    setBodyContent(nextBody.trim());
    if (assistResult?.title && !title.trim()) {
      setTitle(assistResult.title);
    }
    if (assistResult?.category) {
      setCategory(assistResult.category);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setValidationTips([]);

    if (!isAuthenticated) {
      setErrorMessage("Phiên kết nối chưa sẵn sàng. Bạn hãy thử lại sau giây lát.");
      return;
    }
    if (title.trim().length < 5) {
      setErrorMessage("Tiêu đề câu chuyện cần tối thiểu 5 ký tự.");
      return;
    }
    if (wardDisplayName.trim().length < 2 || placeLabel.trim().length < 2) {
      setErrorMessage("Vui lòng điền tên Phường/Xã/Đặc khu và địa danh gắn chuyện.");
      return;
    }
    if (requiresSourceNote && sourceNote.trim().length < 5) {
      setErrorMessage("Truyện Tư liệu lịch sử bắt buộc ghi rõ nguồn tham khảo.");
      return;
    }
    if (!meetsWordRange) {
      setErrorMessage(
        `Nội dung cần từ ${BUSINESS_RULES.STORY_MIN_WORDS} đến ${BUSINESS_RULES.STORY_MAX_WORDS} từ (hiện có ${wordCount} từ).`,
      );
      return;
    }

    const province = PROVINCE_BY_CODE.get(provinceCode) ?? VIETNAM_PROVINCES[0];
    const isWardUrban = /^phường(?:\s|$)/iu.test(wardDisplayName.trim());

    setSubmitting(true);
    try {
      const result = await onSubmitStory({
        title: title.trim(),
        category,
        originDeclaration,
        sourceNote: sourceNote.trim() ? sourceNote.trim() : undefined,
        locationType: toLocationType(visibilityChoice),
        lat: province.centerLat,
        lng: province.centerLng,
        provinceCode: province.code,
        wardDisplayName: wardDisplayName.trim(),
        placeLabel: placeLabel.trim(),
        isWardUrban,
        bodyContent: bodyContent.trim(),
        pasteRatio: 0,
        composeSeconds: 180,
      });
      setCreatedResult(result);
    } catch (err) {
      if (err instanceof DemoApiError) {
        setErrorMessage(err.message);
        const rawIssues = err.details?.issues;
        if (Array.isArray(rawIssues)) {
          setValidationTips(rawIssues as Tier1IssueItem[]);
        }
      } else {
        setErrorMessage("Chưa thể gửi câu chuyện lúc này. Bạn hãy thử lại sau giây lát.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="chr-cp-page" aria-label="Bàn viết Kể Chuyện mới">
      <div className="chr-cp-container">
        <header className="chr-cp-head">
          <div>
            <p className="chr-cp-eyebrow chr-t-micro">Bàn Viết Ký Ức · 34 Tỉnh/Thành</p>
            <h1 className="chr-cp-title chr-t-display">Kể Một Câu Chuyện Mới</h1>
          </div>

          <div className="chr-cp-art-swatch" aria-hidden="true">
            <span className="chr-cp-art-seal">
              <RegionalSealGlyph provinceCode={provinceCode} size={26} />
            </span>
            <div className="chr-cp-art-copy">
              <span className="chr-cp-art-mood chr-t-label">{previewArtwork.regionMood}</span>
              <span className="chr-cp-art-coords chr-t-micro chr-tabular">
                {previewArtwork.monogram} · {previewArtwork.coordLabel}
              </span>
            </div>
          </div>
        </header>

        {createdResult ? (
          <div className="chr-cp-success">
            <div className="chr-cp-success-seal" aria-hidden="true">
              <CheckSealIcon size={30} />
            </div>
            <p className="chr-cp-eyebrow chr-t-micro">Đã tiếp nhận bản thảo</p>
            <h2 className="chr-t-display">Cảm ơn bạn đã góp ký ức cho vùng đất này</h2>
            <p className="chr-t-body">
              Câu chuyện đã được bảo vệ riêng tư vùng địa điểm và chuyển tới ban biên tập kiểm duyệt.
              Khi xuất bản, 20% mở đầu sẽ tự động làm đoạn đọc thử trên Bản Đồ.
            </p>
            <div className="chr-cp-success-actions">
              <button type="button" className="chr-cp-btn-ghost chr-t-label" onClick={resetForm}>
                Kể thêm chuyện khác
              </button>
              <button type="button" className="chr-cp-btn-primary chr-t-label" onClick={onDoneGoMap}>
                Quay lại Bản Đồ →
              </button>
            </div>
          </div>
        ) : (
          <div className="chr-cp-desk">
            <form className="chr-cp-paper" onSubmit={handleSubmit}>
              {errorMessage && (
                <div className="chr-cp-alert" role="alert">
                  <strong>{errorMessage}</strong>
                  {validationTips.length > 0 && (
                    <ul className="chr-cp-alert-list">
                      {Array.from(
                        new Set(
                          validationTips.map(
                            (issue) => issue.message ?? "Vui lòng điều chỉnh lại đoạn nội dung này.",
                          ),
                        ),
                      ).map((text) => (
                        <li key={text}>{text}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <section className="chr-cp-step" aria-labelledby="chr-cp-step-1">
                <div className="chr-cp-step-head">
                  <span className="chr-cp-step-num chr-t-micro chr-tabular">01</span>
                  <h2 id="chr-cp-step-1" className="chr-cp-step-title chr-t-label">
                    Chọn vị trí mờ trong 34 tỉnh/thành
                  </h2>
                </div>

                <div className="chr-cp-field-grid">
                  <label className="chr-cp-field" htmlFor="chr-story-province">
                    <span className="chr-cp-label chr-t-label">Tỉnh / Thành phố</span>
                    <select
                      id="chr-story-province"
                      name="story_province"
                      className="chr-cp-control"
                      value={provinceCode}
                      onChange={(e) => setProvinceCode(e.target.value)}
                    >
                      {VIETNAM_PROVINCES.map((prov) => (
                        <option key={prov.code} value={prov.code}>
                          {formatProvinceDisplay(prov)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="chr-cp-field" htmlFor="chr-story-visibility">
                    <span className="chr-cp-label chr-t-label">Mức hiển thị địa điểm</span>
                    <select
                      id="chr-story-visibility"
                      name="story_visibility"
                      className="chr-cp-control"
                      value={visibilityChoice}
                      onChange={(e) => setVisibilityChoice(e.target.value as VisibilityChoice)}
                    >
                      <option value="fuzzy">Vùng mờ riêng tư (300m–500m)</option>
                      <option value="public">Địa danh công cộng</option>
                    </select>
                  </label>

                  <label className="chr-cp-field" htmlFor="chr-story-ward">
                    <span className="chr-cp-label chr-t-label">Phường / Xã / Đặc khu</span>
                    <input
                      id="chr-story-ward"
                      name="story_ward"
                      type="text"
                      autoComplete="off"
                      className="chr-cp-control"
                      value={wardDisplayName}
                      onChange={(e) => setWardDisplayName(e.target.value)}
                      placeholder="Phường Hoàn Kiếm, Xã Đồng Văn, Đặc khu Côn Đảo…"
                      maxLength={80}
                      required
                    />
                  </label>

                  <label className="chr-cp-field" htmlFor="chr-story-place">
                    <span className="chr-cp-label chr-t-label">Địa danh gắn chuyện</span>
                    <input
                      id="chr-story-place"
                      name="story_place"
                      type="text"
                      autoComplete="off"
                      className="chr-cp-control"
                      value={placeLabel}
                      onChange={(e) => setPlaceLabel(e.target.value)}
                      placeholder="Gần cổng Ô Quan Chưởng, bến đò cũ…"
                      maxLength={120}
                      required
                    />
                  </label>
                </div>
              </section>

              <section className="chr-cp-step" aria-labelledby="chr-cp-step-2">
                <div className="chr-cp-step-head">
                  <span className="chr-cp-step-num chr-t-micro chr-tabular">02</span>
                  <h2 id="chr-cp-step-2" className="chr-cp-step-title chr-t-label">
                    Chủ đề &amp; Khai báo nguồn gốc
                  </h2>
                </div>

                <div className="chr-cp-field-grid">
                  <label className="chr-cp-field" htmlFor="chr-story-category">
                    <span className="chr-cp-label chr-t-label">Chủ đề câu chuyện</span>
                    <select
                      id="chr-story-category"
                      name="story_category"
                      className="chr-cp-control"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as StoryCategory)}
                    >
                      {(Object.keys(CHRONICLE_CANONICAL_CATEGORIES) as StoryCategory[]).map(
                        (key) => (
                          <option key={key} value={key}>
                            {CHRONICLE_CANONICAL_CATEGORIES[key]}
                          </option>
                        ),
                      )}
                    </select>
                  </label>

                  <label className="chr-cp-field" htmlFor="chr-story-origin">
                    <span className="chr-cp-label chr-t-label">Nguồn gốc câu chuyện</span>
                    <select
                      id="chr-story-origin"
                      name="story_origin"
                      className="chr-cp-control"
                      value={originDeclaration}
                      onChange={(e) => setOriginDeclaration(e.target.value as OriginDeclaration)}
                    >
                      {(Object.keys(ORIGIN_LABELS) as OriginDeclaration[]).map((key) => (
                        <option key={key} value={key}>
                          {ORIGIN_LABELS[key]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="chr-cp-field chr-cp-field--source" htmlFor="chr-story-source">
                  <span className="chr-cp-label chr-t-label">
                    Nguồn tham khảo{" "}
                    <em className={`chr-cp-source-tag${requiresSourceNote ? " is-required" : ""}`}>
                      {requiresSourceNote ? "(Bắt buộc với Tư liệu lịch sử)" : "(Tùy chọn)"}
                    </em>
                  </span>
                  <input
                    id="chr-story-source"
                    name="story_source"
                    type="text"
                    autoComplete="off"
                    className="chr-cp-control"
                    value={sourceNote}
                    onChange={(e) => setSourceNote(e.target.value)}
                    maxLength={500}
                    placeholder="Tên sách tư liệu, bia ký hoặc lời kể của người cao niên địa phương…"
                    required={requiresSourceNote}
                  />
                </label>
              </section>

              <section className="chr-cp-step chr-cp-step--manuscript" aria-labelledby="chr-cp-step-3">
                <div className="chr-cp-step-head">
                  <span className="chr-cp-step-num chr-t-micro chr-tabular">03</span>
                  <h2 id="chr-cp-step-3" className="chr-cp-step-title chr-t-label">
                    Viết &amp; chọn đoạn mở 20%
                  </h2>
                  <span className="chr-cp-title-limit chr-t-micro chr-tabular">
                    {title.length}/{BUSINESS_RULES.STORY_TITLE_MAX_CHARS} ký tự
                  </span>
                </div>

                <label className="chr-cp-manuscript-title-wrap" htmlFor="chr-story-title">
                  <span className="chr-sr-only">Tiêu đề câu chuyện</span>
                  <input
                    id="chr-story-title"
                    name="story_title"
                    type="text"
                    autoComplete="off"
                    className="chr-cp-title-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={BUSINESS_RULES.STORY_TITLE_MAX_CHARS}
                    placeholder="Đặt một tiêu đề giàu dư vị cho câu chuyện của bạn…"
                    required
                  />
                </label>

                <label className="chr-cp-manuscript-body-wrap" htmlFor="chr-story-body">
                  <span className="chr-sr-only">Nội dung câu chuyện</span>
                  <textarea
                    id="chr-story-body"
                    name="story_body"
                    rows={12}
                    className="chr-cp-body-textarea"
                    value={bodyContent}
                    onChange={(e) => setBodyContent(e.target.value)}
                    placeholder="Kể lại câu chuyện gắn với con ngõ, cây cầu, mái đình nơi bạn đi qua. Tránh ghi số nhà cụ thể, số điện thoại hay thông tin đời tư…"
                    required
                  />
                </label>

                <div className="chr-cp-word-status">
                  <div className="chr-cp-word-meta chr-t-label chr-tabular">
                    <span
                      className={`chr-cp-word-count${meetsWordRange ? " is-valid" : ""}${isOverMaxWords ? " is-over" : ""}`}
                    >
                      {wordCount} / {BUSINESS_RULES.STORY_MIN_WORDS}–{BUSINESS_RULES.STORY_MAX_WORDS} từ
                    </span>
                    <span className="chr-cp-word-hint">
                      {isOverMaxWords
                        ? "Vượt giới hạn độ dài tối đa"
                        : meetsWordRange
                          ? "Đạt chuẩn độ dài bản thảo"
                          : `Cần thêm ${BUSINESS_RULES.STORY_MIN_WORDS - wordCount} từ nữa`}
                    </span>
                  </div>
                  <div className="chr-cp-word-track" aria-hidden="true">
                    <span
                      className={`chr-cp-word-fill${meetsWordRange ? " is-valid" : ""}${isOverMaxWords ? " is-over" : ""}`}
                      style={{ transform: `scaleX(${wordRatio})` }}
                    />
                  </div>
                </div>
              </section>

              <footer className="chr-cp-paper-foot">
                <p className="chr-cp-foot-note chr-t-label">
                  Nghe Kể giữ 20% mở đầu làm đoạn đọc thử và che mờ vị trí gốc để bảo vệ đời tư cư dân.
                </p>
                <button
                  type="submit"
                  className="chr-cp-btn-primary chr-t-label"
                  disabled={submitting || !isAuthenticated}
                >
                  {submitting ? "Đang đóng triện gửi duyệt…" : "Đóng triện gửi duyệt"}
                </button>
              </footer>
            </form>

            <aside className="chr-cp-assistant" aria-label="Cột Trợ lý biên tập">
              <div className="chr-cp-assistant-head">
                <div className="chr-cp-assistant-title-row">
                  <span className="chr-cp-assistant-badge chr-t-micro">
                    <QuillIcon size={13} />
                    Trợ lý biên tập
                  </span>
                  <button
                    type="button"
                    className="chr-cp-assistant-toggle chr-t-label"
                    aria-expanded={assistOpenMobile}
                    onClick={() => setAssistOpenMobile((prev) => !prev)}
                  >
                    <span>{assistOpenMobile ? "Thu gọn" : "Mở trợ lý"}</span>
                    {assistOpenMobile ? <ChevronUpIcon size={14} /> : <ChevronDownIcon size={14} />}
                  </button>
                </div>
                <p className="chr-cp-assistant-desc chr-t-body">
                  Trau chuốt từ ý thô của chính bạn mà không bịa thêm sự kiện, chỉnh nhịp kể sâu lắng
                  hoặc rà luật 34 tỉnh/thành trước khi gửi.
                </p>
              </div>

              <div className={`chr-cp-assistant-body${assistOpenMobile ? " is-open" : ""}`}>
                <div className="chr-cp-assist-actions">
                  <button
                    type="button"
                    className="chr-cp-assist-btn chr-t-label"
                    disabled={assistLoadingMode !== null}
                    onClick={() => void handleRunStoryAssist("expand_draft")}
                  >
                    <QuillIcon size={15} />
                    <span className="chr-cp-assist-btn-copy">
                      <strong>
                        {assistLoadingMode === "expand_draft"
                          ? "Đang mở rộng bản thảo…"
                          : "Mở rộng từ ý thô"}
                      </strong>
                      <small>Phát triển chi tiết bạn ghi thành bài kể liền mạch</small>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="chr-cp-assist-btn chr-t-label"
                    disabled={assistLoadingMode !== null}
                    onClick={() => void handleRunStoryAssist("podcast_polish")}
                  >
                    <QuillIcon size={15} />
                    <span className="chr-cp-assist-btn-copy">
                      <strong>
                        {assistLoadingMode === "podcast_polish"
                          ? "Đang chỉnh nhịp kể…"
                          : "Chỉnh nhịp kể sâu lắng"}
                      </strong>
                      <small>Ngắt câu êm, giàu không khí và giữ trọn mạch chuyện</small>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="chr-cp-assist-btn chr-t-label"
                    disabled={assistLoadingMode !== null}
                    onClick={() => void handleRunStoryAssist("title_and_audit")}
                  >
                    <CheckSealIcon size={15} />
                    <span className="chr-cp-assist-btn-copy">
                      <strong>
                        {assistLoadingMode === "title_and_audit"
                          ? "Đang rà luật & gợi ý tiêu đề…"
                          : "Gợi ý tiêu đề & rà luật"}
                      </strong>
                      <small>Gợi ý tiêu đề, nhận xét 20% đầu và rà quy tắc an toàn</small>
                    </span>
                  </button>
                </div>

                {previousBodyBackup !== null && (
                  <button
                    type="button"
                    className="chr-cp-undo-btn chr-t-label"
                    onClick={() => {
                      setBodyContent(previousBodyBackup);
                      setPreviousBodyBackup(null);
                    }}
                  >
                    Hoàn tác về bản nháp trước
                  </button>
                )}

                {assistError && (
                  <div className="chr-cp-assist-error chr-t-label" role="alert">
                    {assistError}
                  </div>
                )}

                {assistResult && (
                  <div
                    className={`chr-cp-assist-result${assistResult.status === "REFUSED" ? " is-refused" : ""}`}
                    aria-live="polite"
                  >
                    <div className="chr-cp-assist-result-top">
                      <strong className="chr-t-label">
                        {assistResult.status === "REFUSED"
                          ? "Cần chỉnh lại trước khi biên tập"
                          : assistResult.mode === "expand_draft"
                            ? "Bản nháp gợi ý từ ý thô"
                            : assistResult.mode === "podcast_polish"
                              ? "Bản chỉnh nhịp kể sâu lắng"
                              : "Nhận xét 20% mở đầu & rà luật"}
                      </strong>
                      <button
                        type="button"
                        className="chr-cp-assist-dismiss chr-t-micro"
                        onClick={() => setAssistResult(null)}
                      >
                        Ẩn
                      </button>
                    </div>

                    {assistResult.hook_20pct_tip && (
                      <p className="chr-cp-assist-tip chr-t-body">
                        <strong>
                          {assistResult.status === "REFUSED"
                            ? "Hướng dẫn điều chỉnh:"
                            : "Móc câu 20% mở đầu:"}
                        </strong>{" "}
                        {assistResult.hook_20pct_tip}
                      </p>
                    )}

                    {assistResult.title_suggestions.length > 0 && (
                      <div className="chr-cp-assist-titles">
                        <span className="chr-t-micro chr-cp-sublabel">Chạm để chọn tiêu đề:</span>
                        <div className="chr-cp-title-pills">
                          {assistResult.title_suggestions.map((suggestion) => (
                            <button
                              key={suggestion}
                              type="button"
                              className="chr-cp-title-pill chr-t-label"
                              onClick={() => setTitle(suggestion)}
                            >
                              {suggestion}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {assistResult.safety_notes.length > 0 && (
                      <ul className="chr-cp-assist-notes chr-t-label">
                        {assistResult.safety_notes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    )}

                    {assistResult.status === "OK" && assistResult.body && (
                      <div className="chr-cp-assist-preview">
                        <div className="chr-cp-assist-preview-head chr-t-micro chr-tabular">
                          <span>Bản gợi ý · {countWords(assistResult.body)} từ</span>
                          <button
                            type="button"
                            className="chr-cp-apply-btn chr-t-label"
                            onClick={() => handleApplyAssistedText(assistResult.body)}
                          >
                            Áp dụng vào bài
                          </button>
                        </div>
                        <p className="chr-cp-assist-preview-text">{assistResult.body}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="chr-cp-guidelines">
                  <p className="chr-t-micro chr-cp-sublabel">Chuẩn biên tập Nghe Kể</p>
                  <ul className="chr-cp-guidelines-list chr-t-label">
                    <li>
                      Độ dài chuẩn {BUSINESS_RULES.STORY_MIN_WORDS}–{BUSINESS_RULES.STORY_MAX_WORDS}{" "}
                      từ; 20% đầu bài là đoạn đọc thử.
                    </li>
                    <li>Dùng tên Phường / Xã / Đặc khu thuộc 34 tỉnh/thành Việt Nam.</li>
                    <li>Không ghi số nhà cụ thể gắn tin đồn, số điện thoại hay thông tin cá nhân.</li>
                  </ul>
                </div>

                <footer className="chr-cp-assistant-foot">
                  <button
                    type="button"
                    className="chr-cp-sample-link chr-t-label"
                    onClick={fillSampleDraft}
                  >
                    Thử điền bản nháp minh họa
                  </button>
                </footer>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
