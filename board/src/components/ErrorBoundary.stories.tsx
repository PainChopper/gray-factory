import type { Meta, StoryObj } from '@storybook/react-vite';
import { ErrorBoundary } from './ErrorBoundary';

function Broken(): never {
  throw new Error('a sample failure');
}

const meta = {
  title: 'Board/ErrorBoundary',
  component: ErrorBoundary,
  args: { part: 'the task', resetKeys: [], children: <Broken /> },
} satisfies Meta<typeof ErrorBoundary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The message stands where the failed part was. */
export const InThePage: Story = {};

/** The message of the ticket window: over the page, with a button to close it. */
export const OverThePage: Story = { args: { part: 'the ticket window', onClose: () => undefined } };
