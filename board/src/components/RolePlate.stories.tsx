import type { Meta, StoryObj } from '@storybook/react-vite';
import { ROLES } from '../model';
import { RolePlate } from './RolePlate';

const meta = {
  title: 'Board/RolePlate',
  component: RolePlate,
  args: { role: 'CODER' },
  argTypes: { role: { control: 'select', options: [...ROLES] } },
} satisfies Meta<typeof RolePlate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Coder: Story = {};

export const AllRoles: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 10 }}>
      {ROLES.map((role) => (
        <RolePlate key={role} role={role} />
      ))}
    </div>
  ),
};
