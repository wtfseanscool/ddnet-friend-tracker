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
      className="relative z-50"
    >
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />

      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Dialog.Panel className="mx-auto max-w-sm rounded-lg bg-white dark:bg-gray-800 p-6 shadow-xl">
          <div className="flex items-center gap-3 mb-4">
            <ExclamationTriangleIcon className="h-6 w-6 text-amber-500" />
            <Dialog.Title className="text-lg font-medium text-gray-900 dark:text-gray-100">
              Exit DDNet Friend Tracker
            </Dialog.Title>
          </div>

          <Dialog.Description className="text-sm text-gray-600 dark:text-gray-300 mb-6">
            What would you like to do when closing the application?
          </Dialog.Description>

          <div className="space-y-3 mb-4">
            <button
              onClick={() => handleChoice('quit')}
              className="w-full px-4 py-2 text-left rounded-md bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
            >
              <div className="font-medium">Quit Application</div>
              <div className="text-xs opacity-75">
                Close completely and stop running
              </div>
            </button>

            <button
              onClick={() => handleChoice('tray')}
              className="w-full px-4 py-2 text-left rounded-md bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
            >
              <div className="font-medium">Minimize to Tray</div>
              <div className="text-xs opacity-75">
                Keep running in the background
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2 mb-4">
            <input
              type="checkbox"
              id="remember"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500"
            />
            <label
              htmlFor="remember"
              className="text-sm text-gray-600 dark:text-gray-300"
            >
              Remember my choice
            </label>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => handleChoice('cancel')}
              className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100 transition-colors"
            >
              Cancel
            </button>
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}
