import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Question, QuestionReview } from '@quiz/contracts';
import { ApiError, type DashboardClient, type QuestionSheetImportPlan, type QuestionSheetImportOperation } from './api/client';
import { approvedQuestionCount, filterQuestions, questionStatusBucket, type QuestionStatusFilter } from './tiktokSessionLogic';
import { PriorityTopicSettingsCard } from './PriorityTopicSettingsPage';

type QuestionReviewPageProps = {
  client: DashboardClient;
  token: string;
  questionsPerRound: number;
  onQuestionsPerRoundChange: (count: number) => void;
  onQuestionsChanged: () => void;
};

const statusLabels: Record<QuestionStatusFilter, string> = {
  ALL: 'Tất cả trạng thái',
  PENDING: 'Chờ duyệt (DEMO / PENDING)',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
};

function difficultyLabel(difficulty: Question['difficulty']) {
  return difficulty === 'EASY' ? 'Dễ' : difficulty === 'MEDIUM' ? 'Trung bình' : 'Khó';
}

function topicLabel(topic: string) {
  return topic.replace(/[-_]/g, ' ').replace(/^./, (first) => first.toLocaleUpperCase('vi'));
}

function isPending(question: Question) {
  return questionStatusBucket(question) === 'PENDING';
}

function QuestionSheetImportPanel({ client, token, onImported }: {
  client: DashboardClient;
  token: string;
  onImported: () => Promise<void>;
}) {
  const [enabled, setEnabled] = useState(false);
  const [checking, setChecking] = useState(true);
  const [url, setUrl] = useState('');
  const [preview, setPreview] = useState<{ token: string; plan: QuestionSheetImportPlan } | null>(null);
  const [busy, setBusy] = useState<'preview' | 'apply' | 'template' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);

  useEffect(() => {
    let mounted = true;
    setChecking(true);
    void client.getQuestionSheetImportEnabled(token).then((value) => {
      if (mounted) setEnabled(value);
    }).catch(() => {
      if (mounted) setEnabled(false);
    }).finally(() => {
      if (mounted) setChecking(false);
    });
    return () => { mounted = false; };
  }, [client, token]);

  const archiveCount = preview?.plan.operations.filter((operation) => operation.kind === 'delete').length ?? 0;
  const hasErrors = Boolean(preview?.plan.errors.length);
  const hasChanges = Boolean(preview?.plan.operations.length);

  async function runPreview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('preview');
    setError('');
    setNotice('');
    setConfirmArchive(false);
    setPreview(null);
    try {
      const result = await client.previewQuestionSheetImport(token, url.trim());
      setPreview({ token: result.token, plan: result.plan });
      if (result.plan.operations.length === 0 && result.plan.errors.length === 0)
        setNotice('Không có thay đổi nào cần nhập từ bảng tính này.');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : 'Không xem trước được Google Sheet.');
    } finally {
      setBusy(null);
    }
  }

  async function applyPreview() {
    if (!preview || preview.plan.errors.length > 0 || busy) return;
    setBusy('apply');
    setError('');
    setNotice('');
    setConfirmArchive(false);
    try {
      const result = await client.applyQuestionSheetImport(token, preview.token);
      setPreview(null);
      await onImported();
      setNotice(`Đã nhập: thêm ${result.added}, sửa ${result.edited}, chuyển lưu trữ ${result.archived}. Các câu đang chờ duyệt; không câu nào được tự duyệt.`);
    } catch (cause) {
      if (!(cause instanceof ApiError && cause.code === 'SHEET_IMPORT_LOCKED'))
        setPreview(null);
      setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : 'Không nhập được bộ câu hỏi.');
    } finally {
      setBusy(null);
    }
  }

  async function downloadTemplate() {
    setBusy('template');
    setError('');
    try {
      const blob = await client.downloadQuestionSheetImportTemplate(token);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = 'mau-cau-hoi.xlsx';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được mẫu XLSX.');
    } finally {
      setBusy(null);
    }
  }

  function renderQuestion(question: Question, approvalStatus = question.approvalStatus) {
    return <div className="sheet-import-question">
      <strong>{question.prompt}</strong>
      <ol>{question.options.map((option, index) => <li key={option.id}>{String.fromCharCode(65 + index)}. {option.text}{option.id === question.correctOptionId ? ' — Đáp án đúng' : ''}</li>)}</ol>
      <p>Chủ đề: {topicLabel(question.subtopicId)} · Độ khó: {difficultyLabel(question.difficulty)} · Trạng thái sau nhập: {approvalStatus}</p>
    </div>;
  }

  function renderOperation(operation: QuestionSheetImportOperation) {
    if (operation.kind === 'edit') return <article className="sheet-import-detail" key={`${operation.kind}-${operation.rowNumber}`}>
      <h4>Dòng {operation.rowNumber} · Sửa · {operation.before.id}</h4>
      {operation.changes.map((change) => <div className="sheet-import-change" key={`${change.field}-${change.before}-${change.after}`}>
        <strong>{change.field}</strong><p><span>Trước:</span> {change.before || '—'}</p><p><span>Sau:</span> {change.after || '—'}</p>
      </div>)}
    </article>;
    if (operation.kind === 'delete') return <article className="sheet-import-detail" key={`${operation.kind}-${operation.rowNumber}`}>
      <h4>Dòng {operation.rowNumber} · Chuyển lưu trữ · {operation.before.id}</h4>{renderQuestion(operation.before, 'ARCHIVED')}
    </article>;
    return <article className="sheet-import-detail" key={`${operation.kind}-${operation.rowNumber}`}>
      <h4>Dòng {operation.rowNumber} · Thêm · {operation.topicName}</h4>{renderQuestion(operation.after)}
    </article>;
  }

  if (checking) return <section className="sheet-import panel" aria-label="Nhập từ Google Sheet"><p role="status">Đang kiểm tra chức năng nhập…</p></section>;
  if (!enabled) return null;

  return <section className="sheet-import panel" aria-labelledby="sheet-import-title">
    <div className="sheet-import-heading">
      <div><span className="eyebrow">NHẬP BỘ CÂU HỎI</span><h2 id="sheet-import-title">Nhập từ Google Sheet</h2></div>
      <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void downloadTemplate()}>{busy === 'template' ? 'Đang tải…' : 'Tải mẫu XLSX'}</button>
    </div>
    <p className="sheet-import-warning">Ai có link đều xem được đáp án. Chỉ gửi link cho người cần sửa câu hỏi.</p>
    <form className="sheet-import-form" onSubmit={(event) => void runPreview(event)}>
      <label htmlFor="question-sheet-url">Link Google Sheet</label>
      <div className="sheet-import-input-row">
        <input id="question-sheet-url" type="url" required maxLength={4096} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" disabled={busy !== null} />
        <button className="primary-button" type="submit" disabled={busy !== null || !url.trim()}>{busy === 'preview' ? 'Đang xem trước…' : 'Xem trước'}</button>
      </div>
      <p className="sheet-import-help">Sheet cần mở quyền xem bằng link và giữ nguyên mẫu cột trong sheet “Cau hoi”.</p>
    </form>
    {error && <div className="alert alert-error" role="alert">{error}</div>}
    {notice && <div className="alert alert-success" role="status">{notice}</div>}
    {preview && <div className="sheet-import-preview" aria-live="polite">
      <h3>Kết quả xem trước</h3>
      <div className="sheet-import-counts">
        <div><span>Thêm</span><strong>{preview.plan.counts.add}</strong></div>
        <div><span>Sửa</span><strong>{preview.plan.counts.edit}</strong></div>
        <div><span>Xoá</span><strong>{preview.plan.counts.delete}</strong></div>
        <div><span>Giữ</span><strong>{preview.plan.counts.keep}</strong></div>
        <div><span>Đổi đáp án đúng</span><strong>{preview.plan.correctAnswerChanges}</strong></div>
      </div>
      {preview.plan.errors.length > 0 && <div className="sheet-import-issues is-error"><h4>Lỗi — chưa thể nhập</h4><ul>{preview.plan.errors.map((issue, index) => <li key={`${issue.rowNumber}-${index}`}>Dòng {issue.rowNumber}{issue.questionId ? ` · ${issue.questionId}` : ''}: {issue.message}</li>)}</ul></div>}
      {preview.plan.warnings.length > 0 && <div className="sheet-import-issues is-warning"><h4>Cảnh báo</h4><ul>{preview.plan.warnings.map((issue, index) => <li key={`${issue.rowNumber}-${index}`}>Dòng {issue.rowNumber}{issue.questionId ? ` · ${issue.questionId}` : ''}: {issue.message}</li>)}</ul></div>}
      {preview.plan.tooLongWarnings.length > 0 && <div className="sheet-import-issues is-warning"><h4>Câu vượt giới hạn độ dài</h4><ul>{preview.plan.tooLongWarnings.map((issue, index) => <li key={`${issue.rowNumber}-${index}`}>Dòng {issue.rowNumber}: {issue.message}</li>)}</ul></div>}
      <details className="sheet-import-detail-toggle">
        <summary>Chi tiết trước / sau ({preview.plan.operations.length} thay đổi)</summary>
        {preview.plan.operations.length ? <div className="sheet-import-details">{preview.plan.operations.map(renderOperation)}</div> : <p className="sheet-import-no-change">Không có thay đổi chi tiết.</p>}
      </details>
      {!hasChanges && !hasErrors && <p className="sheet-import-no-change">Không có thay đổi nào. DB chưa bị ghi.</p>}
      <button className="primary-button" type="button" disabled={busy !== null || hasErrors || !hasChanges} onClick={() => archiveCount ? setConfirmArchive(true) : void applyPreview()}>
        {busy === 'apply' ? 'Đang nhập…' : 'Nhập vào hàng chờ duyệt'}
      </button>
      <p className="sheet-import-no-change">Xem trước chỉ đọc bảng tính và DB; chưa ghi dữ liệu.</p>
    </div>}
    {confirmArchive && preview && <div className="modal-backdrop" role="presentation"><section className="review-modal sheet-import-confirm" role="dialog" aria-modal="true" aria-labelledby="sheet-import-confirm-title">
      <span className="eyebrow">XÁC NHẬN LƯU TRỮ</span><h3 id="sheet-import-confirm-title">Chuyển {archiveCount} câu sang lưu trữ?</h3>
      <p>{archiveCount} câu sẽ được chuyển sang ARCHIVED và giữ trong cơ sở dữ liệu. Các câu thêm hoặc sửa vẫn nằm trong hàng chờ duyệt.</p>
      <div className="modal-actions"><button className="secondary-button" type="button" onClick={() => setConfirmArchive(false)}>Huỷ</button><button className="danger-button" type="button" disabled={busy !== null} onClick={() => void applyPreview()}>Xác nhận nhập</button></div>
    </section></div>}
  </section>;
}

export function QuestionReviewPage({ client, token, questionsPerRound, onQuestionsPerRoundChange, onQuestionsChanged }: QuestionReviewPageProps) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [statusFilter, setStatusFilter] = useState<QuestionStatusFilter>('PENDING');
  const [topicFilter, setTopicFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [rejectingQuestion, setRejectingQuestion] = useState<Question | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setQuestions(await client.getQuestions(token));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được danh sách câu hỏi.');
    } finally {
      setLoading(false);
    }
  }, [client, token]);

  useEffect(() => { void refresh(); }, [refresh]);

  const filteredQuestions = useMemo(() => filterQuestions(questions, {
    status: statusFilter,
    topic: topicFilter,
    difficulty: difficultyFilter,
  }), [questions, statusFilter, topicFilter, difficultyFilter]);
  const pendingFilteredQuestions = useMemo(() => filteredQuestions.filter(isPending), [filteredQuestions]);
  const approvedCount = useMemo(() => approvedQuestionCount(questions), [questions]);
  const topics = useMemo(() => [...new Set(questions.map((question) => question.subtopicId))].sort(), [questions]);

  async function review(question: Question, decision: QuestionReview['decision'], reason?: string) {
    setBusyId(question.id);
    setError('');
    setNotice('');
    try {
      await client.reviewQuestion(token, question.id, decision, reason);
      setNotice(decision === 'APPROVE' ? 'Đã duyệt câu hỏi.' : 'Đã từ chối câu hỏi.');
      if (decision === 'REJECT') {
        setRejectingQuestion(null);
        setRejectReason('');
      }
      await refresh();
      onQuestionsChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không cập nhật được trạng thái câu hỏi.');
    } finally {
      setBusyId(null);
    }
  }

  async function approveFilteredQuestions() {
    const pending = pendingFilteredQuestions;
    if (!pending.length) {
      setBulkConfirmOpen(false);
      return;
    }
    setBusyId('*');
    setError('');
    setNotice('');
    setBulkConfirmOpen(false);
    let approved = 0;
    try {
      for (const question of pending) {
        await client.reviewQuestion(token, question.id, 'APPROVE');
        approved += 1;
      }
      setNotice(`Đã duyệt ${approved} câu hỏi.`);
    } catch (cause) {
      setError(`Đã duyệt ${approved}/${pending.length} câu. ${cause instanceof Error ? cause.message : 'Có lỗi khi duyệt câu hỏi.'}`);
    } finally {
      if (approved > 0) onQuestionsChanged();
      await refresh();
      setBusyId(null);
    }
  }

  function submitRejection(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rejectingQuestion || !rejectReason.trim()) return;
    void review(rejectingQuestion, 'REJECT', rejectReason.trim());
  }

  return <section className="question-review-page" aria-labelledby="question-review-title">
    <div className="review-heading">
      <div><span className="eyebrow">NGÂN HÀNG CÂU HỎI</span><h1 id="question-review-title">Duyệt câu hỏi</h1><p>Chỉ câu đã duyệt mới được dùng trong phiên TikTok LIVE.</p></div>
      <button className="secondary-button" type="button" onClick={() => void refresh()} disabled={loading || busyId !== null}>{loading ? 'Đang tải…' : 'Tải lại'}</button>
    </div>

    {error && <div className="alert alert-error" role="alert">{error}<button type="button" aria-label="Đóng" onClick={() => setError('')}>×</button></div>}
    {notice && <div className="alert alert-success" role="status">{notice}<button type="button" aria-label="Đóng" onClick={() => setNotice('')}>×</button></div>}

    <div className="review-summary panel">
      <div><span className="eyebrow">SẴN SÀNG CHO TIKTOK LIVE</span><strong>Đã duyệt {approvedCount} / cần {questionsPerRound} cho một vòng</strong></div>
      <label>Số câu mỗi vòng<select value={questionsPerRound} onChange={(event) => onQuestionsPerRoundChange(Number(event.target.value))}><option value={10}>10 câu</option><option value={15}>15 câu</option><option value={20}>20 câu</option></select></label>
    </div>

    <PriorityTopicSettingsCard client={client} token={token} />

    <QuestionSheetImportPanel client={client} token={token} onImported={async () => {
      setStatusFilter('PENDING');
      await refresh();
      onQuestionsChanged();
    }} />

    <div className="review-toolbar panel">
      <label>Trạng thái<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as QuestionStatusFilter)}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Chủ đề<select value={topicFilter} onChange={(event) => setTopicFilter(event.target.value)}><option value="">Tất cả chủ đề</option>{topics.map((topic) => <option key={topic} value={topic}>{topicLabel(topic)}</option>)}</select></label>
      <label>Độ khó<select value={difficultyFilter} onChange={(event) => setDifficultyFilter(event.target.value)}><option value="">Mọi độ khó</option><option value="EASY">Dễ</option><option value="MEDIUM">Trung bình</option><option value="HARD">Khó</option></select></label>
      <span className="review-result-count">{filteredQuestions.length} câu</span>
    </div>

    <div className="review-bulk-row">
      <span>{pendingFilteredQuestions.length} câu đang chờ duyệt trong kết quả lọc</span>
      <button className="primary-button" type="button" disabled={loading || busyId !== null || pendingFilteredQuestions.length === 0} onClick={() => setBulkConfirmOpen(true)}>Duyệt tất cả câu đang lọc ({pendingFilteredQuestions.length})</button>
    </div>

    {loading ? <div className="panel empty-state">Đang tải câu hỏi…</div> : filteredQuestions.length === 0 ? <div className="panel empty-state">Không có câu hỏi phù hợp bộ lọc.</div> : <div className="question-review-list">
      {filteredQuestions.map((question) => {
        const status = questionStatusBucket(question);
        const demo = question.verificationStatus === 'DEMO' || question.tags.includes('DEMO');
        const isBusy = busyId === question.id || busyId === '*';
        return <article className="question-review-card panel" key={question.id}>
          <header className="question-card-header">
            <div><span className={`review-status-tag status-${(status ?? 'pending').toLowerCase()}`}>{status ? statusLabels[status] : 'Chưa phân loại'}</span>{demo && <span className="demo-tag">DEMO</span>}<span className="question-taxonomy">{topicLabel(question.subtopicId)} · {difficultyLabel(question.difficulty)}</span></div>
            <span className="question-version">v{question.version}</span>
          </header>
          <h2>{question.prompt}</h2>
          <ol className="review-options">{question.options.map((option, index) => {
            const correct = option.id === question.correctOptionId;
            return <li className={correct ? 'is-correct' : ''} key={option.id}><b>{String.fromCharCode(65 + index)}</b><span>{option.text}</span>{correct && <strong>Đáp án đúng</strong>}</li>;
          })}</ol>
          <div className="question-explanation"><b>Giải thích</b><p>{question.explanation || 'Chưa có giải thích.'}</p></div>
          <footer className="question-card-footer"><small>Sửa câu: sắp có</small><div>
            {status === 'PENDING' && <>
              <button className="secondary-button" type="button" disabled={isBusy || busyId !== null} onClick={() => { setRejectingQuestion(question); setRejectReason(''); }}>Từ chối</button>
              <button className="primary-button" type="button" disabled={isBusy || busyId !== null} onClick={() => void review(question, 'APPROVE')}>{busyId === question.id ? 'Đang duyệt…' : 'Duyệt'}</button>
            </>}
          </div></footer>
        </article>;
      })}
    </div>}

    {bulkConfirmOpen && <div className="modal-backdrop" role="presentation"><section className="review-modal" role="dialog" aria-modal="true" aria-labelledby="bulk-review-title">
      <span className="eyebrow">XÁC NHẬN THAO TÁC</span><h2 id="bulk-review-title">Duyệt {pendingFilteredQuestions.length} câu hỏi?</h2><p>Hệ thống sẽ duyệt {pendingFilteredQuestions.length} câu đang chờ trong kết quả lọc hiện tại. Các câu đã duyệt hoặc bị từ chối không bị thay đổi.</p>
      <div className="modal-actions"><button className="secondary-button" type="button" onClick={() => setBulkConfirmOpen(false)}>Huỷ</button><button className="primary-button" type="button" disabled={!pendingFilteredQuestions.length || busyId !== null} onClick={() => void approveFilteredQuestions()}>Xác nhận duyệt</button></div>
    </section></div>}

    {rejectingQuestion && <div className="modal-backdrop" role="presentation"><form className="review-modal" role="dialog" aria-modal="true" aria-labelledby="reject-review-title" onSubmit={submitRejection}>
      <span className="eyebrow">TỪ CHỐI CÂU HỎI</span><h2 id="reject-review-title">Nhập lý do từ chối</h2><p>{rejectingQuestion.prompt}</p>
      <label>Lý do <textarea autoFocus required maxLength={500} value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} placeholder="Nêu lý do để người biên soạn xử lý" /></label>
      <div className="modal-actions"><button className="secondary-button" type="button" onClick={() => setRejectingQuestion(null)}>Huỷ</button><button className="danger-button" type="submit" disabled={!rejectReason.trim() || busyId !== null}>Từ chối câu hỏi</button></div>
    </form></div>}
  </section>;
}
