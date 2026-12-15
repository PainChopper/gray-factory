import type { Meta, StoryObj } from '@storybook/react-vite';
import { ALL_STATES } from '../model';
import { STATE_META, StateIcon } from './StateIcon';
import { StatePill } from './StatePill';

const meta = {
  title: 'Board/StateIcon',
  component: StateIcon,
  args: { state: 'DONE', size: 22 },
  argTypes: {
    state: { control: 'select', options: [...ALL_STATES] },
    size: { control: { type: 'range', min: 12, max: 36, step: 2 } },
  },
} satisfies Meta<typeof StateIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

/** All 8 canonical colorful SVG state icons and pills (Deep Sea palette). */
export const AllEightStates: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(210px, 1fr))', gap: 12, maxWidth: 960 }}>
      {ALL_STATES.map((state) => {
        const info = STATE_META[state];
        const isDone = state === 'DONE';
        return (
          <div
            key={state}
            style={{
              background: isDone ? 'linear-gradient(145deg,#1b3532,#202c31)' : '#242b30',
              border: `1px solid ${isDone ? '#2ee8a566' : '#2e373c'}`,
              boxShadow: isDone ? 'inset 3px 0 0 #2ee8a5' : undefined,
              borderRadius: 10,
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <StateIcon state={state} size={22} />
              <StatePill state={state} iconSize={13} />
            </div>
            <div style={{ fontSize: '.85em', color: '#e4e9e9' }}>{info.description}</div>
            <div style={{ fontSize: '.75em', color: '#8b979a', fontFamily: 'var(--mono)' }}>{info.scope}</div>
          </div>
        );
      })}
    </div>
  ),
};

/** Single icon with interactive state and size controls. */
export const SingleIcon: Story = {};

/** All 8 state pills in one row. */
export const AllStatePills: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {ALL_STATES.map((state) => (
        <StatePill key={state} state={state} />
      ))}
    </div>
  ),
};
