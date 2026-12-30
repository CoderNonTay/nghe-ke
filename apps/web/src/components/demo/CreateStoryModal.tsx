"use client";

import type {
  CreateStoryInput,
  LocationType,
  OriginDeclaration,
  StoryCategory,
} from "@nghe-ke/shared";
import { BUSINESS_RULES, countWords, VIETNAM_PROVINCES } from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useMemo, useState } from "react";
import {
  type CreateStoryResponse,
  DemoApiError,
  requestDemoStoryAssist,
} from "./demo-api";
import {
  CATEGORY_META,
  DEMO_SAMPLE_STORY_DRAFT,
  formatProvinceDisplay,
  ORIGIN_LABELS,
  PROVINCE_BY_CODE,
} from "./demo-data";
import type { StoryAssistMode, StoryAssistResponse } from "./demo-story-assist-types";
import { CheckSealIcon, CloseIcon, MicVoiceIcon, QuillIcon } from "./DemoIcons";

interface Tier1IssueItem {
  readonly message?: string;
}

interface CreateStoryModalProps {
  open: boolean;
  isAuthenticated: boolean;
  defaultProvinceCode: string;
  onClose: () => void;
  onSubmitStory: (input: CreateStoryInput) => Promise<CreateStoryResponse>;
  /** Khi nhúng trực tiếp làm Tab 3 Kể Chuyện trong khung Mobile 1:1 */
  embedded?: boolean;
}

export function CreateStoryModal({
  open,
  isAuthenticated,
  defaultProvinceCode,
  onClose,
  onSubmitStory,
  embedded = false,
}: CreateStoryModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<StoryCategory>("LEGEND_MYSTERY");
  const [originDeclaration, setOriginDeclaration] = useState<OriginDeclaration>("ORAL_FOLKLORE");
  const [sourceNote, setSourceNote] = useState("");
  const [locationType, setLocationType] = useState<LocationType>("FUZZY_ZONE");
  const [provinceCode, setProvinceCode] = useState<string>(defaultProvinceCode || "01");
  const [wardDisplayName, setWardDisplayName] = useState("Phường Hoàn Kiếm");
  const [placeLabel, setPlaceLabel] = useState("");
  const [bodyContent, setBodyContent] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationTips, setValidationTips] = useState<readonly Tier1IssueItem[]>([]);
  const [createdResult, setCreatedResult] = useState<CreateStoryResponse | null>(null);

  const [assistLoadingMode, setAssistLoadingMode] = useState<StoryAssistMode | null>(null);
  const [assistError, setAssistError] = useState<string | null>(null);
  const [assistResult, setAssistResult] = useState<StoryAssistResponse | null>(null);
  const [previousBodyBackup, setPreviousBodyBackup] = useState<string | null>(null);
  const [copiedPodcast, setCopiedPodcast] = useState(false);

  const wordCount = useMemo(() => countWords(bodyContent), [bodyContent]);
  const meetsMinWords =
    wordCount >= BUSINESS_RULES.STORY_MIN_WORDS && wordCount <= BUSINESS_RULES.STORY_MAX_WORDS;
  const requiresSourceNote = originDeclaration === "REAL_HISTORICAL";

  if (!open) return null;

  const fillSampleDraft = () => {
    setTitle(DEMO_SAMPLE_STORY_DRAFT.title);
    setCategory(DEMO_SAMPLE_STORY_DRAFT.category);
    setOriginDeclaration(DEMO_SAMPLE_STORY_DRAFT.originDeclaration);
    setSourceNote(DEMO_SAMPLE_STORY_DRAFT.sourceNote);
    setLocationType(DEMO_SAMPLE_STORY_DRAFT.locationType);
    setProvinceCode(DEMO_SAMPLE_STORY_DRAFT.provinceCode);
    setWardDisplayName(DEMO_SAMPLE_STORY_DRAFT.wardDisplayName);
    setPlaceLabel(DEMO_SAMPLE_STORY_DRAFT.placeLabel);
    setBodyContent(DEMO_SAMPLE_STORY_DRAFT.bodyContent);
    setErrorMessage(null);
    setValidationTips([]);
    setCreatedResult(null);
    setAssistError(null);
    setAssistResult(null);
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
    setCopiedPodcast(false);
    const trimmedDraft = bodyContent.trim();
    if (trimmedDraft.length < 12) {
      setAssistError(
        "Hãy viết vài ý thô hoặc một đoạn nháp (tối thiểu 12 ký tự) vào khung nội dung để trợ lý biên tập đúng chi tiết của bạn mà không bịa thêm sự kiện.",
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
        setAssistError("Trợ lý viết truyện tạm thời chưa phản hồi. Hãy thử lại sau giây lát.");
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

  const handleCopyPodcastScript = async (scriptText: string) => {
    if (!scriptText.trim() || typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(scriptText.trim());
      setCopiedPodcast(true);
    } catch {
      setCopiedPodcast(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setValidationTips([]);

    if (!isAuthenticated) {
      setErrorMessage("Phiên trải nghiệm chưa sẵn sàng kết nối. Hãy thử lại sau giây lát.");
      return;
    }

    if (title.trim().length < 5) {
      setErrorMessage("Tiêu đề câu chuyện cần tối thiểu 5 ký tự.");
      return;
    }
    if (wardDisplayName.trim().length < 2 || placeLabel.trim().length < 2) {
      setErrorMessage("Vui lòng điền tên Phường/Xã/Đặc khu và địa điểm gắn chuyện.");
      return;
    }
    if (requiresSourceNote && sourceNote.trim().length < 5) {
      setErrorMessage("Truyện Tư liệu lịch sử cần ghi rõ nguồn tham khảo.");
      return;
    }
    if (!meetsMinWords) {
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
        locationType,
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
        setErrorMessage("Chưa thể gửi câu chuyện lúc này. Bạn hãy thử lại nhé.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const sheetContent = (
    <div className={embedded ? "nk-mobile-compose-surface" : "nk-modal-sheet nk-modal-composer"}>
      {!embedded && <div className="nk-sheet-grabber" aria-hidden="true" />}
      <header className="nk-modal-header nk-composer-header">
        <div className="nk-modal-title-group">
          {embedded ? (
            <div className="nk-m-compose-title-stack">
              <p className="nk-m-eyebrow">Sáng tác · Góp ký ức</p>
              <h2>Kể Chuyện Mới</h2>
            </div>
          ) : (
            <>
              <QuillIcon size={18} />
              <h2>Kể một câu chuyện mới</h2>
            </>
          )}
        </div>

        <button type="button" className="nk-sample-fill-btn" onClick={fillSampleDraft}>
          {embedded ? "Điền mẫu" : "Điền nhanh truyện mẫu"}
        </button>

        {!embedded && (
          <button
            type="button"
            className="nk-circle-icon-btn nk-composer-close-btn"
            onClick={onClose}
            aria-label="Đóng khung viết truyện"
          >
            <CloseIcon size={17} />
          </button>
        )}
      </header>

      <div className={embedded ? "nk-mobile-compose-body" : "nk-modal-body"}>
          {createdResult ? (
            <div className="nk-submit-success">
              <div className="nk-submit-success-icon">
                <CheckSealIcon size={28} />
              </div>
              <h3>Cảm ơn bạn đã gửi câu chuyện</h3>
              <p>
                Câu chuyện đã được tiếp nhận và bảo vệ riêng tư vùng địa điểm. Biên tập viên sẽ xem
                xét và đưa lên bản đồ trong thời gian sớm nhất.
              </p>
              <div className="nk-submit-success-actions">
                <button type="button" className="nk-btn-secondary" onClick={resetForm}>
                  Kể thêm chuyện khác
                </button>
                <button type="button" className="nk-btn-primary" onClick={onClose}>
                  Quay lại bản đồ
                </button>
              </div>
            </div>
          ) : (
            <form className="nk-compose-form" onSubmit={handleSubmit}>
              {errorMessage && (
                <div className="nk-inline-alert is-error" role="alert">
                  <strong>{errorMessage}</strong>
                  {validationTips.length > 0 && (
                    <ul className="nk-validation-list">
                      {validationTips.map((issue) => (
                        <li key={issue.message ?? "tip"}>
                          {issue.message ?? "Vui lòng điều chỉnh lại đoạn nội dung này."}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <label className="nk-field" htmlFor="nk-story-title">
                <span>Tên câu chuyện</span>
                <input
                  id="nk-story-title"
                  name="story_title"
                  type="text"
                  autoComplete="off"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={BUSINESS_RULES.STORY_TITLE_MAX_CHARS}
                  placeholder="Ví dụ: Ánh đèn dầu đêm đông dưới vòm gạch cũ Ô Quan Chưởng…"
                  required
                />
              </label>

              <div className="nk-field-row">
                <label className="nk-field" htmlFor="nk-story-category">
                  <span>Chủ đề</span>
                  <select
                    id="nk-story-category"
                    name="story_category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as StoryCategory)}
                  >
                    {(Object.keys(CATEGORY_META) as StoryCategory[]).map((key) => (
                      <option key={key} value={key}>
                        {CATEGORY_META[key].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="nk-field" htmlFor="nk-story-origin">
                  <span>Nguồn gốc câu chuyện</span>
                  <select
                    id="nk-story-origin"
                    name="story_origin"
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

              <div className="nk-field-row">
                <label className="nk-field" htmlFor="nk-story-province">
                  <span>Tỉnh/Thành phố (34 tỉnh/thành)</span>
                  <select
                    id="nk-story-province"
                    name="story_province"
                    value={provinceCode}
                    onChange={(e) => setProvinceCode(e.target.value)}
                  >
                    {VIETNAM_PROVINCES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {formatProvinceDisplay(p)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="nk-field" htmlFor="nk-story-location-type">
                  <span>Mức hiển thị địa điểm</span>
                  <select
                    id="nk-story-location-type"
                    name="story_location_type"
                    value={locationType}
                    onChange={(e) => setLocationType(e.target.value as LocationType)}
                  >
                    <option value="FUZZY_ZONE">Khu vực riêng tư (vùng mờ)</option>
                    <option value="PUBLIC_LANDMARK">Địa danh công cộng</option>
                  </select>
                </label>
              </div>

              <div className="nk-field-row">
                <label className="nk-field" htmlFor="nk-story-ward">
                  <span>Phường / Xã / Đặc khu</span>
                  <input
                    id="nk-story-ward"
                    name="story_ward"
                    type="text"
                    autoComplete="off"
                    value={wardDisplayName}
                    onChange={(e) => setWardDisplayName(e.target.value)}
                    placeholder="Phường Hoàn Kiếm…"
                    maxLength={80}
                    required
                  />
                </label>

                <label className="nk-field" htmlFor="nk-story-place">
                  <span>Địa danh gắn chuyện</span>
                  <input
                    id="nk-story-place"
                    name="story_place"
                    type="text"
                    autoComplete="off"
                    value={placeLabel}
                    onChange={(e) => setPlaceLabel(e.target.value)}
                    placeholder="Gần cổng Ô Quan Chưởng…"
                    maxLength={120}
                    required
                  />
                </label>
              </div>

              <label className="nk-field" htmlFor="nk-story-source">
                <span>
                  Nguồn tham khảo {requiresSourceNote ? "(Bắt buộc cho Tư liệu lịch sử)" : "(Tùy chọn)"}
                </span>
                <input
                  id="nk-story-source"
                  name="story_source"
                  type="text"
                  autoComplete="off"
                  value={sourceNote}
                  onChange={(e) => setSourceNote(e.target.value)}
                  maxLength={500}
                  placeholder="Lời kể của người dân địa phương hoặc tên sách tư liệu…"
                  required={requiresSourceNote}
                />
              </label>

              <section className="nk-ai-assist-panel" aria-label="Trợ lý viết truyện AI">
                <div className="nk-ai-assist-head">
                  <div className="nk-ai-assist-title-wrap">
                    <span className="nk-ai-assist-badge">
                      <QuillIcon size={13} />
                      Trợ lý viết truyện AI
                    </span>
                    <p className="nk-ai-assist-desc">
                      Biên tập từ ý thô của bạn (không bịa sự kiện), chuốt nhịp kể Podcast đêm
                      khuya hoặc gợi ý tiêu đề &amp; rà luật 34 tỉnh/thành.
                    </p>
                  </div>
                  {previousBodyBackup !== null && (
                    <button
                      type="button"
                      className="nk-ai-assist-undo-btn"
                      onClick={() => {
                        setBodyContent(previousBodyBackup);
                        setPreviousBodyBackup(null);
                      }}
                    >
                      Hoàn tác bản trước
                    </button>
                  )}
                </div>

                <div className="nk-ai-assist-actions">
                  <button
                    type="button"
                    className="nk-ai-assist-btn"
                    disabled={assistLoadingMode !== null}
                    onClick={() => void handleRunStoryAssist("expand_draft")}
                  >
                    <QuillIcon size={14} />
                    <span>
                      {assistLoadingMode === "expand_draft"
                        ? "Đang phát triển bài…"
                        : "Mở rộng từ ý thô"}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="nk-ai-assist-btn"
                    disabled={assistLoadingMode !== null}
                    onClick={() => void handleRunStoryAssist("podcast_polish")}
                  >
                    <MicVoiceIcon size={14} />
                    <span>
                      {assistLoadingMode === "podcast_polish"
                        ? "Đang chuốt nhịp kể…"
                        : "Chuốt nhịp Podcast"}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="nk-ai-assist-btn"
                    disabled={assistLoadingMode !== null}
                    onClick={() => void handleRunStoryAssist("title_and_audit")}
                  >
                    <CheckSealIcon size={14} />
                    <span>
                      {assistLoadingMode === "title_and_audit"
                        ? "Đang rà luật & tiêu đề…"
                        : "Gợi ý tiêu đề & rà luật"}
                    </span>
                  </button>
                </div>

                {assistError && (
                  <div className="nk-ai-assist-feedback is-error" role="alert">
                    {assistError}
                  </div>
                )}

                {assistResult && (
                  <div
                    className={`nk-ai-assist-result${assistResult.status === "REFUSED" ? " is-refused" : ""}`}
                    aria-live="polite"
                  >
                    <div className="nk-ai-assist-result-top">
                      <strong>
                        {assistResult.status === "REFUSED"
                          ? "Cần chỉnh lại trước khi biên tập"
                          : assistResult.mode === "expand_draft"
                            ? "Bản nháp gợi ý từ ý thô của bạn"
                            : assistResult.mode === "podcast_polish"
                              ? "Kịch bản nhịp kể Podcast đêm khuya"
                              : "Nhận xét móc câu 20% & rà luật Nghe Kể"}
                      </strong>
                      <button
                        type="button"
                        className="nk-ai-assist-dismiss"
                        onClick={() => setAssistResult(null)}
                        aria-label="Ẩn gợi ý trợ lý"
                      >
                        Ẩn
                      </button>
                    </div>

                    {assistResult.hook_20pct_tip && (
                      <p className="nk-ai-assist-tip">
                        <strong>
                          {assistResult.status === "REFUSED"
                            ? "Hướng dẫn chỉnh sửa:"
                            : "Móc câu 20% đầu bài:"}
                        </strong>{" "}
                        {assistResult.hook_20pct_tip}
                      </p>
                    )}

                    {assistResult.title_suggestions.length > 0 && (
                      <div className="nk-ai-assist-titles">
                        <span className="nk-ai-assist-sublabel">Chạm để chọn tiêu đề:</span>
                        <div className="nk-ai-assist-title-pills">
                          {assistResult.title_suggestions.map((suggestion) => (
                            <button
                              key={suggestion}
                              type="button"
                              className="nk-ai-title-pill"
                              onClick={() => setTitle(suggestion)}
                            >
                              {suggestion}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {assistResult.safety_notes.length > 0 && (
                      <ul className="nk-ai-assist-notes">
                        {assistResult.safety_notes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    )}

                    {assistResult.status === "OK" && assistResult.body && (
                      <div className="nk-ai-assist-preview-box">
                        <div className="nk-ai-assist-preview-meta">
                          <span>Bản truyện gợi ý · {countWords(assistResult.body)} từ</span>
                          <button
                            type="button"
                            className="nk-ai-apply-btn"
                            onClick={() => handleApplyAssistedText(assistResult.body)}
                          >
                            Áp dụng vào bài viết
                          </button>
                        </div>
                        <p className="nk-ai-assist-preview-text">{assistResult.body}</p>
                      </div>
                    )}

                    {assistResult.status === "OK" && assistResult.podcast_script && (
                      <div className="nk-ai-assist-preview-box">
                        <div className="nk-ai-assist-preview-meta">
                          <span>
                            Kịch bản đọc chậm · {countWords(assistResult.podcast_script)} từ
                          </span>
                          <div className="nk-ai-assist-preview-actions">
                            <button
                              type="button"
                              className="nk-ai-secondary-btn"
                              onClick={() => void handleCopyPodcastScript(assistResult.podcast_script)}
                            >
                              {copiedPodcast ? "Đã sao chép" : "Sao chép kịch bản"}
                            </button>
                            <button
                              type="button"
                              className="nk-ai-apply-btn"
                              onClick={() => handleApplyAssistedText(assistResult.podcast_script)}
                            >
                              Dùng làm nội dung bài
                            </button>
                          </div>
                        </div>
                        <pre className="nk-ai-assist-script">{assistResult.podcast_script}</pre>
                      </div>
                    )}
                  </div>
                )}
              </section>

              <label className="nk-field" htmlFor="nk-story-body">
                <span className="nk-field-label-split">
                  <span>Nội dung câu chuyện</span>
                  <span
                    className={`nk-word-counter nk-tabular${meetsMinWords ? " is-valid" : ""}`}
                  >
                    {wordCount} / {BUSINESS_RULES.STORY_MIN_WORDS} từ tối thiểu
                  </span>
                </span>
                <div className="nk-compose-word-meter" aria-hidden="true">
                  <div
                    className={`nk-compose-word-meter-fill${meetsMinWords ? " is-valid" : ""}`}
                    style={{
                      width: `${Math.min(100, Math.round((wordCount / BUSINESS_RULES.STORY_MIN_WORDS) * 100))}%`,
                    }}
                  />
                </div>
                <textarea
                  id="nk-story-body"
                  name="story_body"
                  rows={8}
                  value={bodyContent}
                  onChange={(e) => setBodyContent(e.target.value)}
                  placeholder="Kể lại câu chuyện gắn với con ngõ, cây cầu, mái đình nơi bạn đi qua. Tránh ghi số nhà cụ thể, số điện thoại hay thông tin cá nhân của người đang sống…"
                  required
                />
              </label>

              <div className="nk-compose-footer">
                <p className="nk-compose-hint">
                  Nghe Kể tự động giữ 20% đầu làm đoạn đọc thử và che mờ vị trí gốc để bảo vệ đời tư.
                </p>
                <button
                  type="submit"
                  className="nk-btn-primary"
                  disabled={submitting || !isAuthenticated}
                >
                  {submitting ? "Đang gửi câu chuyện…" : "Gửi câu chuyện"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
  );

  if (embedded) {
    return sheetContent;
  }

  return (
    <div
      className="nk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Kể một câu chuyện mới"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      {sheetContent}
    </div>
  );
}
