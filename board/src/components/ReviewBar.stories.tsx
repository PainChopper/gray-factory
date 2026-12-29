import type { Meta, StoryObj } from '@storybook/react-vite';
import { useLayoutEffect } from 'react';
import type { BoardTask, BoardTicket } from '../model';
import type { ReviewFailure } from '../review';
import { NOW, ago, task, ticket } from '../sample';
import { useReviews, type DraftFile, type ReviewDraft } from '../useReviews';
import { StoryTaskDetail } from './StoryTaskDetail';

interface ReviewStoryProps {
  task: BoardTask;
  tickets: BoardTicket[];
  draft?: Partial<ReviewDraft>;
  /** What the host of the story answers to a decision; null is success. */
  answer?: ReviewFailure | null;
}

/** The task header with a host that only answers: the board is not read again. */
function ReviewStory({ task: shown, tickets, draft, answer = null }: ReviewStoryProps) {
  const reviews = useReviews(
    async () => answer,
    () => undefined,
  );
  // The draft of the story is put in as the form would put it.
  const { update } = reviews;
  useLayoutEffect(() => update(shown.id, () => draft ?? {}), [update, shown.id, draft]);
  return (
    <div style={{ padding: 20 }}>
      <StoryTaskDetail task={shown} tickets={tickets} now={NOW} reviews={reviews} />
    </div>
  );
}

const waiting = task({
  id: 24,
  externalId: null,
  title: 'Accept tasks from the board',
  state: 'IN_REVIEW',
  updatedAt: ago(12),
  description: 'Why: the owner accepts work from the board, without opening the chat.',
});
const done = [
  ticket({ ticketId: 'T0166', taskId: 24, role: 'ANALYST', name: 'board-acceptance-server', state: 'DONE' }),
  ticket({ ticketId: 'T0167', taskId: 24, role: 'ANALYST', name: 'board-acceptance-page', state: 'DONE' }),
];
const open = done.map((item) => ({ ...item, state: 'IN_PROGRESS' as const }));

const picture = (name: string): File =>
  new File(
    ['<svg xmlns="http://www.w3.org/2000/svg" width="160" height="100"><rect width="160" height="100" fill="#2e373c"/><rect x="90" y="60" width="50" height="22" fill="#4fc9c0"/></svg>'],
    name,
    { type: 'image/svg+xml' },
  );
const attached = (id: number, file: File): DraftFile => ({ id, name: file.name, file, fresh: false });
const note = 'The note form does not open on a full screen at 1024.\nSee the marked place in the picture.';
const three = [
  attached(1, picture('screenshot-1.png')),
  attached(2, picture('screenshot-2.png')),
  attached(3, new File(['host log'], 'board-host.log')),
];

const meta = {
  title: 'Board/ReviewBar',
  component: ReviewStory,
  parameters: { layout: 'fullscreen' },
  args: { task: waiting, tickets: done },
} satisfies Meta<typeof ReviewStory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WaitsForReview: Story = {};

export const ConfirmWithOpenTickets: Story = { args: { tickets: open, draft: { view: 'confirm' } } };

export const EmptyForm: Story = { args: { draft: { view: 'form' } } };

export const FormWithThreeFiles: Story = { args: { draft: { view: 'form', note, files: three } } };

/** The lead has moved the task while the note was being sent. */
export const Refused: Story = {
  args: {
    task: { ...waiting, state: 'IN_PROGRESS' },
    draft: { view: 'form', note, files: three, failure: { decision: 'return', status: 409, error: null, updatedAt: waiting.updatedAt } },
  },
};
