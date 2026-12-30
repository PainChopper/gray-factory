import { useState, type ComponentProps } from 'react';
import type { Drags } from '../layout/regrow';
import { useReviews } from '../useReviews';
import { TaskDetail } from './TaskDetail';

type PanelProps = ComponentProps<typeof TaskDetail>;
type Told = 'task' | 'tickets' | 'now';
export type StoryTaskDetailProps = Pick<PanelProps, Told> & Partial<Omit<PanelProps, Told>>;

const ignore = () => undefined;
const EMPTY: Omit<PanelProps, Told | 'canvas' | 'savedDrags' | 'reviews'> = {
  links: [],
  taskLinks: [],
  tasksById: new Map(),
  onOpenTask: ignore,
  onEnterTask: ignore,
  backTaskId: null,
  onBack: ignore,
  ticketsByNumber: new Map(),
  onOpenTicket: ignore,
  ticketDialogOpen: false,
  pointed: undefined,
  onCentred: ignore,
};

/** The task panel of a story: what the page always passes and a story does not care about is empty here. */
export function StoryTaskDetail(props: StoryTaskDetailProps) {
  const reviews = useReviews(async () => null, ignore);
  const [savedDrags] = useState(() => new Map<number, Drags>());
  return <TaskDetail {...EMPTY} canvas={props.task?.id ?? 0} savedDrags={savedDrags} reviews={reviews} {...props} />;
}
