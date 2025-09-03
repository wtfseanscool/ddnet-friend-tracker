import { useState } from 'react';
import { Dialog } from '@headlessui/react';
import {
  DocumentArrowDownIcon,
  DocumentArrowUpIcon,
  ShareIcon,
  ClipboardDocumentIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useAppStore } from '../store';

interface ImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ImportExportModal({ isOpen, onClose }: ImportExportModalProps) {
  const { exportData, importData, createShareCode, loadFromShareCode } =
    useAppStore();
  const [shareCode, setShareCode] = useState('');
  const [inputShareCode, setInputShareCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleExport = async () => {
    try {
      setIsLoading(true);
      setMessage(null);
      await exportData();
      setMessage({
        type: 'success',
        text: 'Friends list exported successfully!',
      });
    } catch (error) {
      setMessage({ type: 'error', text: (error as Error).message });
    } finally {
      setIsLoading(false);
    }
  };

  const handleImport = async () => {
    try {
      setIsLoading(true);
      setMessage(null);
      await importData();
      setMessage({
        type: 'success',
        text: 'Friends list imported successfully!',
      });
    } catch (error) {
      const errorMessage = (error as Error).message;
      // Don't show error for user cancellation
      if (errorMessage !== 'No file selected') {
        setMessage({ type: 'error', text: errorMessage });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateShareCode = async () => {
    try {
      setIsLoading(true);
      setMessage(null);
      const code = await createShareCode();
      setShareCode(code);
      setMessage({
        type: 'success',
        text: 'Share code created and copied to clipboard!',
      });
    } catch (error) {
      setMessage({ type: 'error', text: (error as Error).message });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadShareCode = async () => {
    if (!inputShareCode.trim()) {
      setMessage({ type: 'error', text: 'Please enter a share code' });
      return;
    }

    try {
      setIsLoading(true);
      setMessage(null);
      await loadFromShareCode(inputShareCode.trim());
      setMessage({
        type: 'success',
        text: 'Friends list loaded from share code successfully!',
      });
      setInputShareCode('');
    } catch (error) {
      setMessage({ type: 'error', text: (error as Error).message });
    } finally {
      setIsLoading(false);
    }
  };

  const copyShareCode = async () => {
    try {
      await navigator.clipboard.writeText(shareCode);
      setMessage({ type: 'success', text: 'Share code copied to clipboard!' });
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to copy to clipboard' });
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />

      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Dialog.Panel className="mx-auto max-w-md w-full bg-white dark:bg-dark-surface-primary rounded-lg shadow-xl">
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-dark-border-primary">
            <Dialog.Title className="text-lg font-medium text-gray-900 dark:text-dark-text-primary">
              Import & Export
            </Dialog.Title>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-500 dark:text-dark-text-secondary dark:hover:text-dark-text-primary"
            >
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* File Import/Export Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-gray-900 dark:text-dark-text-primary">
                File Import/Export
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleExport}
                  disabled={isLoading}
                  className="flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-dark-accent-primary hover:bg-dark-accent-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-dark-accent-primary focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-gray-800"
                >
                  <DocumentArrowDownIcon className="h-4 w-4 mr-2" />
                  Export
                </button>

                <button
                  onClick={handleImport}
                  disabled={isLoading}
                  className="flex items-center justify-center px-4 py-2 text-sm font-medium text-gray-700 dark:text-dark-text-primary bg-gray-100 dark:bg-dark-surface-secondary hover:bg-gray-200 dark:hover:bg-dark-surface-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400 dark:focus:ring-dark-accent-primary focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-gray-800"
                >
                  <DocumentArrowUpIcon className="h-4 w-4 mr-2" />
                  Import
                </button>
              </div>
            </div>

            {/* Share Code Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-gray-900 dark:text-dark-text-primary">
                Share Code
              </h3>

              <button
                onClick={handleCreateShareCode}
                disabled={isLoading}
                className="w-full flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-dark-accent-primary hover:bg-dark-accent-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-dark-accent-primary focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-gray-800"
              >
                <ShareIcon className="h-4 w-4 mr-2" />
                Create Share Code
              </button>

              {shareCode && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-gray-700 dark:text-dark-text-secondary">
                    Generated Share Code:
                  </label>
                  <div className="flex">
                    <input
                      type="text"
                      value={shareCode}
                      readOnly
                      className="flex-1 px-3 py-2 text-xs bg-gray-50 dark:bg-dark-surface-secondary border border-gray-300 dark:border-dark-border-primary rounded-l-md text-gray-900 dark:text-dark-text-primary font-mono"
                    />
                    <button
                      onClick={copyShareCode}
                      className="px-3 py-2 bg-gray-200 dark:bg-dark-surface-hover hover:bg-gray-300 dark:hover:bg-dark-surface-tertiary border border-l-0 border-gray-300 dark:border-dark-border-primary rounded-r-md transition-colors"
                    >
                      <ClipboardDocumentIcon className="h-4 w-4 text-gray-600 dark:text-dark-text-secondary" />
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-xs font-medium text-gray-700 dark:text-dark-text-secondary">
                  Load from Share Code:
                </label>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={inputShareCode}
                    onChange={(e) => setInputShareCode(e.target.value)}
                    placeholder="Paste share code here..."
                    className="flex-1 px-3 py-2 text-sm bg-white dark:bg-dark-surface-secondary border border-gray-300 dark:border-dark-border-primary rounded-md text-gray-900 dark:text-dark-text-primary placeholder-gray-500 dark:placeholder-dark-text-tertiary focus:outline-none focus:ring-2 focus:ring-dark-accent-primary focus:border-transparent"
                  />
                  <button
                    onClick={handleLoadShareCode}
                    disabled={isLoading || !inputShareCode.trim()}
                    className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-dark-text-primary bg-gray-100 dark:bg-dark-surface-secondary hover:bg-gray-200 dark:hover:bg-dark-surface-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400 dark:focus:ring-dark-accent-primary focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-gray-800"
                  >
                    Load
                  </button>
                </div>
              </div>
            </div>

            {/* Message Display */}
            {message && (
              <div
                className={`p-3 rounded-md text-sm ${
                  message.type === 'success'
                    ? 'bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200 border border-green-200 dark:border-green-800'
                    : 'bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-800'
                }`}
              >
                {message.text}
              </div>
            )}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-center justify-center py-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-dark-accent-primary"></div>
                <span className="ml-2 text-sm text-gray-600 dark:text-dark-text-secondary">
                  Processing...
                </span>
              </div>
            )}
          </div>

          <div className="px-6 py-4 bg-gray-50 dark:bg-dark-surface-secondary rounded-b-lg">
            <p className="text-xs text-gray-500 dark:text-dark-text-tertiary">
              <strong>Note:</strong> Importing will replace your current friends
              list and settings. Share codes are encrypted and can be safely
              shared with others.
            </p>
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}
