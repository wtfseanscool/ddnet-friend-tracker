import { useState } from 'react';
import { Dialog } from '@headlessui/react';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';

interface ExitDialogProps {
  isOpen: boolean;
  onClose: (choice: {
    action: 'quit' | 'tray' | 'cancel';
    remember: boolean;
  }) => void;
}

export function ExitDialog({ isOpen, onClose }: ExitDialogProps) {
  const [remember, setRemember] = useState(false);

  const handleChoice = (action: 'quit' | 'tray' | 'cancel') => {
    onClose({ action, remember });
    setRemember(false); // Reset for next time
  };

  return (
    <Dialog
      open={isOpen}
      onClose={() => handleChoice('cancel')}
      className="relative z-[60]"
    >
      {/* Backdrop with subtle purple tint */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm"
        aria-hidden="true"
      />

      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Dialog.Panel className="mx-auto max-w-sm rounded-lg bg-white dark:bg-dark-surface-tertiary p-6 shadow-2xl border border-gray-200 dark:border-dark-border-primary animate-slide-up">
          <div className="flex items-center gap-3 mb-4">
            <ExclamationTriangleIcon className="h-6 w-6 text-amber-500 dark:text-dark-accent-secondary" />
            <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-dark-text-primary">
              Close DDNet Friend Tracker
            </Dialog.Title>
          </div>

          <Dialog.Description className="text-sm text-gray-600 dark:text-dark-text-secondary mb-6">
            What would you like to do when closing the application?
          </Dialog.Description>

          <div className="space-y-3 mb-6">
            <button
              onClick={() => handleChoice('quit')}
              className="w-full px-4 py-3 text-left rounded-lg bg-red-50 dark:bg-red-900/10 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/20 border border-red-200 dark:border-red-800/30 transition-all duration-200 group"
            >
              <div className="font-medium group-hover:text-red-800 dark:group-hover:text-red-200 transition-colors">
                Quit Application
              </div>
              <div className="text-xs text-red-600/75 dark:text-red-400/75 mt-1">
                Close completely and stop running
              </div>
            </button>

            <button
              onClick={() => handleChoice('tray')}
              className="w-full px-4 py-3 text-left rounded-lg bg-dark-accent-primary/10 dark:bg-dark-accent-primary/10 text-dark-accent-primary dark:text-dark-accent-secondary hover:bg-dark-accent-primary/20 dark:hover:bg-dark-accent-primary/20 border border-dark-accent-primary/20 dark:border-dark-accent-primary/30 transition-all duration-200 group"
            >
              <div className="font-medium group-hover:text-dark-accent-hover dark:group-hover:text-dark-accent-tertiary transition-colors">
                Minimize to Tray
              </div>
              <div className="text-xs text-dark-accent-primary/75 dark:text-dark-accent-secondary/75 mt-1">
                Keep running in the background
              </div>
            </button>
          </div>

          <div className="flex items-center gap-3 mb-6 p-3 rounded-lg bg-gray-50 dark:bg-dark-surface-secondary border border-gray-200 dark:border-dark-border-secondary">
            <input
              type="checkbox"
              id="remember"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="rounded border-gray-300 dark:border-dark-border-primary text-dark-accent-primary focus:ring-dark-accent-primary focus:ring-offset-0 bg-white dark:bg-dark-surface-primary"
            />
            <label
              htmlFor="remember"
              className="text-sm text-gray-700 dark:text-dark-text-secondary cursor-pointer select-none"
            >
              Remember my choice for next time
            </label>
          </div>

          <div className="flex justify-end gap-3">
            <button
              onClick={() => handleChoice('cancel')}
              className="px-4 py-2 text-sm text-gray-600 dark:text-dark-text-secondary hover:text-gray-800 dark:hover:text-dark-text-primary transition-colors rounded-md hover:bg-gray-100 dark:hover:bg-dark-surface-hover"
            >
              Cancel
            </button>
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}
