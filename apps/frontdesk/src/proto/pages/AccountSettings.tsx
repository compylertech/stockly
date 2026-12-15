// @ts-nocheck
import { useState } from 'react';
import { User, Upload, Lock, Eye, EyeOff, ChevronRight, Trash2, Info } from 'lucide-react';
import { Button } from '../components/ui/button';

export default function AccountSettings() {
  const [activeTab, setActiveTab] = useState('Profile');
  const [securityMenu, setSecurityMenu] = useState('Change Password');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    firstName: 'Sophia Williams',
    lastName: 'Sophia Williams',
    email: 'Sophia Williams',
    phone: 'Sophia Williams',
    role: 'Receptionist',
  });
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [notificationSettings, setNotificationSettings] = useState({
    emailNotifications: true,
    pushNotifications: true,
    smsNotifications: false,
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePasswordChange = (field: string, value: string) => {
    setPasswordData(prev => ({ ...prev, [field]: value }));
  };

  const handleNotificationToggle = (field: string) => {
    setNotificationSettings(prev => ({ ...prev, [field]: !prev[field as keyof typeof prev] }));
  };

  const handleDiscard = () => {
    // Reset form to original values
    setFormData({
      firstName: 'Sophia Williams',
      lastName: 'Sophia Williams',
      email: 'Sophia Williams',
      phone: 'Sophia Williams',
      role: 'Receptionist',
    });
  };

  const handleDiscardPassword = () => {
    setPasswordData({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
  };

  const handleDiscardNotifications = () => {
    setNotificationSettings({
      emailNotifications: true,
      pushNotifications: true,
      smsNotifications: false,
    });
  };

  const handleApplyChanges = () => {
    // Handle form submission
    console.log('Applying changes:', formData);
  };

  const handleApplyPasswordChanges = () => {
    // Handle password change submission
    console.log('Applying password changes:', passwordData);
  };

  const handleApplyNotificationChanges = () => {
    // Handle notification settings submission
    console.log('Applying notification changes:', notificationSettings);
  };

  return (
    <div className="p-6 bg-white min-h-full">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-gray-900 mb-2">Account Settings</h1>
        <p className="text-sm text-gray-500">Manage your preferences and configure various options.</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-8 border-b border-gray-200 mb-8">
        <button
          onClick={() => setActiveTab('Profile')}
          className={`pb-3 text-sm relative cursor-pointer ${
            activeTab === 'Profile'
              ? 'text-[#0E6656]'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Profile
          {activeTab === 'Profile' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0E6656]" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('Privacy and Security')}
          className={`pb-3 text-sm relative cursor-pointer ${
            activeTab === 'Privacy and Security'
              ? 'text-[#0E6656]'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Privacy and Security
          {activeTab === 'Privacy and Security' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0E6656]" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('Notification')}
          className={`pb-3 text-sm relative cursor-pointer ${
            activeTab === 'Notification'
              ? 'text-[#0E6656]'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Notification
          {activeTab === 'Notification' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0E6656]" />
          )}
        </button>
      </div>

      {/* Profile Tab Content */}
      {activeTab === 'Profile' && (
        <div className="max-w-2xl">
          {/* Profile Form Card */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            {/* Upload Image Section */}
            <div className="mb-6 flex items-start gap-4">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                <User className="w-8 h-8 text-gray-400" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm text-gray-900 mb-1">Upload Image</h3>
                <p className="text-xs text-gray-500 mb-3">Min 400x400px, PNG or JPEG</p>
                <Button variant="outline" className="cursor-pointer h-9">
                  <Upload className="w-4 h-4 mr-2" />
                  Upload
                </Button>
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-4">
              {/* First Name */}
              <div>
                <label className="block text-sm text-gray-700 mb-2">
                  First Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.firstName}
                  onChange={(e) => handleInputChange('firstName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
                  placeholder="Sophia Williams"
                />
              </div>

              {/* Last Name */}
              <div>
                <label className="block text-sm text-gray-700 mb-2">
                  Last Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.lastName}
                  onChange={(e) => handleInputChange('lastName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
                  placeholder="Sophia Williams"
                />
              </div>

              {/* Email Address */}
              <div>
                <label className="block text-sm text-gray-700 mb-2">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
                  placeholder="Sophia Williams"
                />
              </div>

              {/* Phone Number */}
              <div>
                <label className="block text-sm text-gray-700 mb-2">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
                  placeholder="Sophia Williams"
                />
              </div>

              {/* Role */}
              <div>
                <label className="block text-sm text-gray-700 mb-2">
                  Role <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.role}
                  onChange={(e) => handleInputChange('role', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
                  placeholder="Receptionist"
                  readOnly
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 mt-6">
              <Button
                variant="outline"
                onClick={handleDiscard}
                className="cursor-pointer h-9"
              >
                Discard
              </Button>
              <Button
                onClick={handleApplyChanges}
                className="bg-[#0E6656] hover:bg-[#0E6656]/90 text-white cursor-pointer h-9"
              >
                Apply Changes
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy and Security Tab */}
      {activeTab === 'Privacy and Security' && (
        <div className="flex gap-6">
          {/* Left Sidebar Menu */}
          <div className="w-48 bg-white border border-gray-200 rounded-lg p-4">
            <div className="mb-4">
              <p className="text-xs text-gray-500 uppercase tracking-wider">SELECT MENU</p>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => setSecurityMenu('Change Password')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${
                  securityMenu === 'Change Password'
                    ? 'bg-gray-100 text-gray-900'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  <span>Change Password</span>
                </div>
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => setSecurityMenu('Delete Account')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${
                  securityMenu === 'Delete Account'
                    ? 'bg-gray-100 text-gray-900'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Account</span>
                </div>
              </button>
            </div>
          </div>

          {/* Right Content Area */}
          <div className="flex-1">
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              {/* Change Password Section */}
              {securityMenu === 'Change Password' && (
                <div>
                  <h3 className="text-gray-900 mb-1">Change Password</h3>
                  <p className="text-sm text-gray-500 mb-6">Update password for enhanced account security.</p>

                  <div className="space-y-4">
                    {/* Current Password */}
                    <div>
                      <label className="block text-sm text-gray-700 mb-2">
                        Current Password<span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2">
                          <Lock className="w-4 h-4 text-gray-400" />
                        </div>
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          value={passwordData.currentPassword}
                          onChange={(e) => handlePasswordChange('currentPassword', e.target.value)}
                          className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
                          placeholder=""
                        />
                        <button
                          type="button"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        >
                          {showCurrentPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* New Password */}
                    <div>
                      <label className="block text-sm text-gray-700 mb-2">
                        New Password<span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2">
                          <Lock className="w-4 h-4 text-gray-400" />
                        </div>
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={passwordData.newPassword}
                          onChange={(e) => handlePasswordChange('newPassword', e.target.value)}
                          className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
                          placeholder=""
                        />
                        <button
                          type="button"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                        >
                          {showNewPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Confirm New Password */}
                    <div>
                      <label className="block text-sm text-gray-700 mb-2">
                        Confirm New Password<span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2">
                          <Lock className="w-4 h-4 text-gray-400" />
                        </div>
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={passwordData.confirmPassword}
                          onChange={(e) => handlePasswordChange('confirmPassword', e.target.value)}
                          className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
                          placeholder=""
                        />
                        <button
                          type="button"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-3 mt-6">
                      <Button
                        variant="outline"
                        onClick={handleDiscardPassword}
                        className="cursor-pointer h-9"
                      >
                        Discard
                      </Button>
                      <Button
                        onClick={handleApplyPasswordChanges}
                        className="bg-[#0E6656] hover:bg-[#0E6656]/90 text-white cursor-pointer h-9"
                      >
                        Apply Changes
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Delete Account Section */}
              {securityMenu === 'Delete Account' && (
                <div>
                  <h3 className="text-gray-900 mb-1">Delete Account</h3>
                  <p className="text-sm text-gray-500 mb-6">Permanently delete your account and all associated data.</p>
                  <p className="text-sm text-gray-500">This feature is coming soon...</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Notification Tab */}
      {activeTab === 'Notification' && (
        <div className="max-w-2xl">
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-gray-900 mb-1">Notification Method</h3>
            <p className="text-sm text-gray-500 mb-6">Choose how you prefer to receive notifications.</p>

            <div className="space-y-4 mb-6">
              {/* Email Notifications */}
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="emailNotifications"
                  checked={notificationSettings.emailNotifications}
                  onChange={() => handleNotificationToggle('emailNotifications')}
                  className="w-5 h-5 mt-0.5 text-[#0E6656] bg-white border-gray-300 rounded cursor-pointer focus:ring-2 focus:ring-[#0E6656]"
                />
                <div className="flex-1">
                  <label htmlFor="emailNotifications" className="text-sm text-gray-900 cursor-pointer">
                    Email Notifications
                  </label>
                  <p className="text-xs text-gray-500 mt-0.5">Receive notifications via email</p>
                </div>
              </div>

              {/* Push Notifications */}
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="pushNotifications"
                  checked={notificationSettings.pushNotifications}
                  onChange={() => handleNotificationToggle('pushNotifications')}
                  className="w-5 h-5 mt-0.5 text-[#0E6656] bg-white border-gray-300 rounded cursor-pointer focus:ring-2 focus:ring-[#0E6656]"
                />
                <div className="flex-1">
                  <label htmlFor="pushNotifications" className="text-sm text-gray-900 cursor-pointer">
                    Push Notifications
                  </label>
                  <p className="text-xs text-gray-500 mt-0.5">Get real-time updates and alerts directly on your device</p>
                </div>
              </div>

              {/* SMS Notifications */}
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="smsNotifications"
                  checked={notificationSettings.smsNotifications}
                  onChange={() => handleNotificationToggle('smsNotifications')}
                  className="w-5 h-5 mt-0.5 text-[#0E6656] bg-white border-gray-300 rounded cursor-pointer focus:ring-2 focus:ring-[#0E6656]"
                />
                <div className="flex-1">
                  <label htmlFor="smsNotifications" className="text-sm text-gray-900 cursor-pointer">
                    SMS Notifications
                  </label>
                  <p className="text-xs text-gray-500 mt-0.5">Receive notifications via SMS</p>
                </div>
              </div>
            </div>

            {/* Info Banner */}
            <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg p-3 mb-6">
              <Info className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-blue-900">
                Maximize your app usage by keeping notification settings active.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={handleDiscardNotifications}
                className="cursor-pointer h-9"
              >
                Discard
              </Button>
              <Button
                onClick={handleApplyNotificationChanges}
                className="bg-[#0E6656] hover:bg-[#0E6656]/90 text-white cursor-pointer h-9"
              >
                Apply Changes
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}