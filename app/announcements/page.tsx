'use client';

import { useState } from 'react';

interface Announcement {
  id: string;
  subject: string;
  message: string;
  recipients: string[];
  sentDate: string;
  status: 'sent' | 'draft' | 'scheduled';
}

// Mock recipients list
const mockRecipients = [
  { id: '1', name: 'All Clients', email: 'clients@example.com', type: 'group' },
  { id: '2', name: 'All Employees', email: 'employees@example.com', type: 'group' },
  { id: '3', name: 'John Doe', email: 'john.doe@example.com', type: 'individual' },
  { id: '4', name: 'Jane Smith', email: 'jane.smith@example.com', type: 'individual' },
  { id: '5', name: 'Robert Johnson', email: 'robert.johnson@example.com', type: 'individual' },
  { id: '6', name: 'Sarah Williams', email: 'sarah.williams@example.com', type: 'individual' },
];

// Mock sent announcements
const initialAnnouncements: Announcement[] = [
  {
    id: '1',
    subject: 'Weekly Meeting Reminder',
    message: 'This is a reminder about our weekly meeting scheduled for Friday at 2 PM.',
    recipients: ['All Employees'],
    sentDate: '2024-01-20',
    status: 'sent',
  },
  {
    id: '2',
    subject: 'Holiday Schedule Update',
    message: 'Please note that the shelter will be closed on Monday for the holiday.',
    recipients: ['All Clients', 'All Employees'],
    sentDate: '2024-01-18',
    status: 'sent',
  },
];

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>(initialAnnouncements);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    subject: '',
    message: '',
    recipients: [] as string[],
    sendImmediately: true,
    scheduledDate: '',
    scheduledTime: '',
  });

  const handleOpenModal = () => {
    setFormData({
      subject: '',
      message: '',
      recipients: [],
      sendImmediately: true,
      scheduledDate: '',
      scheduledTime: '',
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setFormData({
      subject: '',
      message: '',
      recipients: [],
      sendImmediately: true,
      scheduledDate: '',
      scheduledTime: '',
    });
  };

  const handleRecipientToggle = (recipientId: string) => {
    setFormData((prev) => ({
      ...prev,
      recipients: prev.recipients.includes(recipientId)
        ? prev.recipients.filter((id) => id !== recipientId)
        : [...prev.recipients, recipientId],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const recipientNames = formData.recipients.map(
      (id) => mockRecipients.find((r) => r.id === id)?.name || ''
    );

    const newAnnouncement: Announcement = {
      id: Date.now().toString(),
      subject: formData.subject,
      message: formData.message,
      recipients: recipientNames,
      sentDate: formData.sendImmediately
        ? new Date().toISOString().split('T')[0]
        : formData.scheduledDate,
      status: formData.sendImmediately ? 'sent' : 'scheduled',
    };

    setAnnouncements([newAnnouncement, ...announcements]);
    
    // In a real app, this would send the email via API
    console.log('Sending announcement:', {
      ...formData,
      recipientEmails: formData.recipients.map(
        (id) => mockRecipients.find((r) => r.id === id)?.email || ''
      ),
    });

    alert(
      formData.sendImmediately
        ? 'Announcement sent successfully!'
        : 'Announcement scheduled successfully!'
    );
    
    handleCloseModal();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'sent':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'draft':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'scheduled':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  return (
    <div>
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Announcements</h1>
            <p className="text-gray-600 dark:text-gray-400">Create and send announcements via email</p>
          </div>
          <button
            onClick={handleOpenModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create Announcement
          </button>
        </div>
      </div>

      {/* Announcements List */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Announcements</h2>
          <div className="space-y-4">
            {announcements.length === 0 ? (
              <p className="text-gray-500 dark:text-gray-400 text-center py-8">
                No announcements yet. Create your first announcement!
              </p>
            ) : (
              announcements.map((announcement) => (
                <div
                  key={announcement.id}
                  className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      {announcement.subject}
                    </h3>
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(
                        announcement.status
                      )}`}
                    >
                      {announcement.status}
                    </span>
                  </div>
                  <p className="text-gray-600 dark:text-gray-400 mb-3">{announcement.message}</p>
                  <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z"
                        />
                      </svg>
                      <span>To: {announcement.recipients.join(', ')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      <span>Sent: {announcement.sentDate}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Create Announcement Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
              onClick={handleCloseModal}
            ></div>

            <div className="relative inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full z-[101]">
              <div className="bg-white dark:bg-gray-800 px-6 pt-6 pb-4">
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">
                    Create Announcement
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Send an announcement via email to selected recipients.
                  </p>
                </div>
                <button
                  onClick={handleCloseModal}
                  className="absolute top-4 right-4 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>

                <form onSubmit={handleSubmit} className="space-y-4 mt-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Subject
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      placeholder="Enter announcement subject"
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Message
                    </label>
                    <textarea
                      required
                      rows={6}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Enter your announcement message..."
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Recipients
                    </label>
                    <div className="border border-gray-300 dark:border-gray-600 rounded-md p-3 max-h-48 overflow-y-auto bg-gray-50 dark:bg-gray-700">
                      <div className="space-y-2">
                        {mockRecipients.map((recipient) => (
                          <label
                            key={recipient.id}
                            className="flex items-center gap-3 p-2 hover:bg-gray-100 dark:hover:bg-gray-600 rounded cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={formData.recipients.includes(recipient.id)}
                              onChange={() => handleRecipientToggle(recipient.id)}
                              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                            />
                            <div>
                              <span className="text-sm font-medium text-gray-900 dark:text-white">
                                {recipient.name}
                              </span>
                              <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                                ({recipient.email})
                              </span>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={formData.sendImmediately}
                        onChange={(e) =>
                          setFormData({ ...formData, sendImmediately: e.target.checked })
                        }
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        Send immediately
                      </span>
                    </label>
                  </div>

                  {!formData.sendImmediately && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Scheduled Date
                        </label>
                        <input
                          type="date"
                          required={!formData.sendImmediately}
                          value={formData.scheduledDate}
                          onChange={(e) =>
                            setFormData({ ...formData, scheduledDate: e.target.value })
                          }
                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Scheduled Time
                        </label>
                        <input
                          type="time"
                          required={!formData.sendImmediately}
                          value={formData.scheduledTime}
                          onChange={(e) =>
                            setFormData({ ...formData, scheduledTime: e.target.value })
                          }
                          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-4">
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                    >
                      {formData.sendImmediately ? 'Send Announcement' : 'Schedule Announcement'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

