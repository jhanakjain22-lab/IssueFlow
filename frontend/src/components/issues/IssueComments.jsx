import { useEffect, useRef, useState } from 'react'
import { Loader2, MessageSquare, Send } from 'lucide-react'
import Alert from '../common/Alert'
import Avatar from '../common/Avatar'
import {
  createComment,
  listComments,
} from '../../services/commentService'
import { getApiErrorMessage, getApiErrorStatus } from '../../utils/apiError'
import { formatDateTime } from '../../utils/formatters'
import { getPersonName } from '../../utils/issueUtils'

function CommentItem({ comment }) {
  return (
    <li className="flex items-start gap-3">
      <Avatar
        name={comment.author?.name}
        email={comment.author?.email}
        size="sm"
      />
      <div className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm font-semibold text-slate-900">
            {getPersonName(comment.author, 'Unknown author')}
          </p>
          <span className="text-xs text-slate-300" aria-hidden="true">
            •
          </span>
          <time
            dateTime={comment.createdAt}
            className="text-xs text-slate-500"
          >
            {formatDateTime(comment.createdAt)}
          </time>
        </div>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
          {comment.content}
        </p>
      </div>
    </li>
  )
}

function CommentsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="sr-only">Loading comments…</span>
      {[0, 1].map((index) => (
        <div key={index} className="flex items-start gap-3">
          <div className="h-8 w-8 animate-pulse rounded-full bg-slate-200" />
          <div className="flex-1 space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function IssueComments({
  issueId,
  initialCommentCount = 0,
  currentUser,
}) {
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [flash, setFlash] = useState('')
  const submittingRef = useRef(false)

  useEffect(() => {
    let cancelled = false

    setLoading(true)
    setLoadError('')
    setComments([])
    setContent('')
    setSubmitError('')
    setFlash('')

    listComments(issueId)
      .then((data) => {
        if (!cancelled) setComments(data)
      })
      .catch((requestError) => {
        if (cancelled) return

        const status = getApiErrorStatus(requestError)

        if (status === 404) {
          setLoadError(
            'Comments are unavailable or you do not have access to this issue.',
          )
        } else if (status === 403) {
          setLoadError(
            'You do not have permission to view comments for this issue.',
          )
        } else {
          setLoadError(
            getApiErrorMessage(
              requestError,
              'Unable to load comments. Please try again.',
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [issueId, reloadKey])

  const trimmedContent = content.trim()
  const canSubmit = Boolean(trimmedContent) && !submitting
  const commentCount = loading ? initialCommentCount : comments.length

  async function handleSubmit(event) {
    event.preventDefault()

    const nextContent = content.trim()
    if (!nextContent || submittingRef.current) return

    submittingRef.current = true
    setSubmitting(true)
    setSubmitError('')
    setFlash('')

    try {
      const data = await createComment(issueId, nextContent)
      setContent('')
      setFlash(data?.message || 'Comment added successfully.')

      try {
        const refreshedComments = await listComments(issueId)
        setComments(refreshedComments)
      } catch {
        if (data?.comment) {
          setComments((current) => [
            ...current,
            {
              ...data.comment,
              author: currentUser
                ? {
                    id: currentUser.id,
                    name: currentUser.name,
                    email: currentUser.email,
                  }
                : null,
            },
          ])
        }
      }
    } catch (requestError) {
      setSubmitError(
        getApiErrorMessage(
          requestError,
          'Unable to add your comment. Please try again.',
        ),
      )
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <section
      aria-labelledby="issue-comments-heading"
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-6 py-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
          <MessageSquare size={16} aria-hidden="true" />
        </span>
        <h3
          id="issue-comments-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Comments
        </h3>
        <span
          className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
          aria-live="polite"
          aria-label={`${commentCount} ${
            commentCount === 1 ? 'comment' : 'comments'
          }`}
        >
          {commentCount}
        </span>
        {!loading && !loadError && comments.length > 1 && (
          <span className="ml-auto text-xs text-slate-400">Oldest first</span>
        )}
      </div>

      <div className="space-y-5 p-6">
        {flash && (
          <Alert type="success" onDismiss={() => setFlash('')}>
            {flash}
          </Alert>
        )}

        {loading ? (
          <CommentsSkeleton />
        ) : loadError ? (
          <Alert type="error">{loadError}</Alert>
        ) : comments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-5 py-8 text-center">
            <MessageSquare
              size={22}
              className="mx-auto text-slate-300"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No comments yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Start the discussion by adding the first comment.
            </p>
          </div>
        ) : (
          <ol className="space-y-4">
            {comments.map((comment) => (
              <CommentItem key={comment.id} comment={comment} />
            ))}
          </ol>
        )}

        {!loading && loadError && (
          <div>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !loadError && (
          <form
            onSubmit={handleSubmit}
            aria-busy={submitting || undefined}
            className="border-t border-slate-100 pt-5"
          >
            <label
              htmlFor="new-comment"
              className="text-sm font-semibold text-slate-900"
            >
              Add a comment
            </label>

            <div className="mt-3 flex items-start gap-3">
              {currentUser && (
                <Avatar
                  name={currentUser.name}
                  email={currentUser.email}
                  size="sm"
                />
              )}

              <div className="min-w-0 flex-1">
                <textarea
                  id="new-comment"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={3}
                  disabled={submitting}
                  placeholder="Share an update or ask a question…"
                  aria-describedby="comment-visibility-help"
                  className="block w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-6 text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                />

                {submitError && (
                  <p
                    role="alert"
                    className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  >
                    {submitError}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p
                    id="comment-visibility-help"
                    className="text-xs text-slate-400"
                  >
                    Comments are visible to everyone with access to this project.
                  </p>
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none"
                  >
                    {submitting ? (
                      <Loader2
                        size={15}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Send size={15} aria-hidden="true" />
                    )}
                    {submitting ? 'Posting…' : 'Post comment'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
