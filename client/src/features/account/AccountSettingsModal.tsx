import { type FormEvent, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Badge, Button, Input, Modal, Tabs, type TabItem } from '../../components/ui';
import { useAuth } from '../auth/useAuth';
import { AccountSecurityTab } from './AccountSecurityTab';
import { useUpdateAccountName } from './useAccount';

export type AccountSettingsTab = 'profile' | 'security';

export interface AccountSettingsModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: AccountSettingsTab;
}

export function AccountSettingsModal({
  open,
  onClose,
  initialTab = 'profile',
}: AccountSettingsModalProps) {
  const { user } = useAuth();
  const updateNameMutation = useUpdateAccountName();

  const [activeTab, setActiveTab] = useState<AccountSettingsTab>(initialTab);
  const [nameInput, setNameInput] = useState(user?.name ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSavedMessage, setNameSavedMessage] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current && user) {
      setActiveTab(initialTab);
      setNameInput(user.name);
      setNameError(null);
      setNameSavedMessage(null);
    }
    wasOpenRef.current = open;
  }, [open, initialTab, user]);

  if (!user) {
    return null;
  }

  const handleClose = () => {
    setNameError(null);
    setNameSavedMessage(null);
    setNameInput(user.name);
    onClose();
  };

  const handleTabChange = (nextTab: AccountSettingsTab) => {
    setActiveTab(nextTab);
    setNameError(null);
    setNameSavedMessage(null);
    setNameInput(user.name);
  };

  const handleSaveName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNameError(null);
    setNameSavedMessage(null);

    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      setNameError('Display name must be at least 2 characters.');
      return;
    }
    if (trimmed.length > 100) {
      setNameError('Display name must be 100 characters or fewer.');
      return;
    }

    try {
      const response = await updateNameMutation.mutateAsync({ name: trimmed });
      setNameInput(response.user.name);
      setNameSavedMessage('Display name saved.');
      toast.success('Display name updated.');
    } catch (error: unknown) {
      setNameError(
        error instanceof Error ? error.message : 'Unable to update display name right now.',
      );
    }
  };

  const profileContent = (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-canvas/70 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-ink-secondary">Email address</p>
          <p className="mt-0.5 truncate text-sm font-medium text-ink">{user.email}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Badge variant={user.plan === 'pro' ? 'accent' : 'neutral'}>
            {user.plan === 'pro' ? 'Pro' : 'Free'}
          </Badge>
          {user.role === 'admin' && <Badge variant="neutral">Admin</Badge>}
        </div>
      </div>

      <form className="space-y-3.5" onSubmit={(e) => void handleSaveName(e)} noValidate>
        <Input
          label="Display name"
          value={nameInput}
          maxLength={100}
          error={nameError ?? undefined}
          helperText="Shown in your studio header and dashboard."
          onChange={(e) => {
            setNameInput(e.target.value);
            if (nameError) setNameError(null);
            if (nameSavedMessage) setNameSavedMessage(null);
          }}
        />

        {nameSavedMessage && (
          <p role="status" className="text-xs text-success">
            {nameSavedMessage}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="submit"
            size="sm"
            disabled={nameInput.trim() === user.name}
            loading={updateNameMutation.isPending}
          >
            Save name
          </Button>
        </div>
      </form>
    </div>
  );

  const items: ReadonlyArray<TabItem<AccountSettingsTab>> = [
    {
      value: 'profile',
      label: 'Profile',
      content: profileContent,
    },
    {
      value: 'security',
      label: 'Security',
      content: <AccountSecurityTab onCloseModal={handleClose} />,
    },
  ];

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Account settings"
      description="Manage your profile details, password, and active sessions."
      size="md"
    >
      <div className="max-h-[72vh] overflow-y-auto pr-0.5">
        <Tabs
          variant="underline"
          ariaLabel="Account settings sections"
          value={activeTab}
          onChange={handleTabChange}
          items={items}
        />
      </div>
    </Modal>
  );
}
