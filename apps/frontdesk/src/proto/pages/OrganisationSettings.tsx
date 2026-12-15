// @ts-nocheck
import { useState } from 'react';
import { MapPin, Phone, Mail, Globe, Upload, ChevronDown, Search, Plus, Eye, Trash2, Pencil, MessageSquare } from 'lucide-react';
import { Button } from '../components/ui/button';
import exampleImage from '../assets/e64b57559ee09d1d272350f4f2b7b4a9a44ee9e4.png';

export default function OrganisationSettings() {
  const [activeTab, setActiveTab] = useState('Hotel Information');
  const [roomTypeSubTab, setRoomTypeSubTab] = useState('Room type');
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState({
    hotelName: 'Sophia Williams',
    description: '',
    streetAddress: 'Sophia Williams',
    city: 'Sophia Williams',
    state: 'Sophia Williams',
    country: 'Sophia Williams',
    postalCode: 'Sophia Williams',
  });
  const [contactData, setContactData] = useState({
    phoneNumber: '(555) 000-0000',
    phoneCountryCode: '+1',
    email: 'Sophia Williams',
    contactStreetAddress: 'Sophia Williams',
  });
  const [emailNotifications, setEmailNotifications] = useState({
    newReservations: false,
    cancellations: false,
    guestMessages: false,
    paymentConfirmations: false,
    systemUpdates: false,
  });
  const [guestCommunication, setGuestCommunication] = useState({
    automaticMessages: false,
    smsNotifications: false,
  });
  const [language, setLanguage] = useState('English');
  const [currency, setCurrency] = useState('GHS');
  const [dateFormat, setDateFormat] = useState('MM/DD/YYYY');

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleContactChange = (field: string, value: string) => {
    setContactData(prev => ({ ...prev, [field]: value }));
  };

  const handleDiscard = () => {
    setFormData({
      hotelName: 'Sophia Williams',
      description: '',
      streetAddress: 'Sophia Williams',
      city: 'Sophia Williams',
      state: 'Sophia Williams',
      country: 'Sophia Williams',
      postalCode: 'Sophia Williams',
    });
    setContactData({
      phoneNumber: '(555) 000-0000',
      phoneCountryCode: '+1',
      email: 'Sophia Williams',
      contactStreetAddress: 'Sophia Williams',
    });
  };

  const handleApplyChanges = () => {
    console.log('Applying changes:', { ...formData, ...contactData });
  };

  const maxDescriptionLength = 200;
  const descriptionLength = formData.description.length;

  return (
    <div className="p-6 bg-white min-h-full">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-gray-900 mb-2">Organisation Settings</h1>
        <p className="text-sm text-gray-500">Manage your hotel organization settings, user roles, and permissions</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-8 border-b border-gray-200 mb-8">
        <button
          onClick={() => setActiveTab('Hotel Information')}
          className={`pb-3 text-sm relative cursor-pointer ${
            activeTab === 'Hotel Information'
              ? 'text-brand'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Hotel Information
          {activeTab === 'Hotel Information' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('Room type & Rate')}
          className={`pb-3 text-sm relative cursor-pointer ${
            activeTab === 'Room type & Rate'
              ? 'text-brand'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Room type & Rate
          {activeTab === 'Room type & Rate' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('Users')}
          className={`pb-3 text-sm relative cursor-pointer ${
            activeTab === 'Users'
              ? 'text-brand'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Users
          {activeTab === 'Users' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('Roles & Permissions')}
          className={`pb-3 text-sm relative cursor-pointer ${
            activeTab === 'Roles & Permissions'
              ? 'text-brand'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Roles & Permissions
          {activeTab === 'Roles & Permissions' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('General Settings')}
          className={`pb-3 text-sm relative cursor-pointer ${
            activeTab === 'General Settings'
              ? 'text-brand'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          General Settings
          {activeTab === 'General Settings' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
          )}
        </button>
      </div>

      {/* Hotel Information Tab */}
      {activeTab === 'Hotel Information' && (
        <div className="flex gap-6">
          {/* Left Side - Forms */}
          <div className="flex-1 space-y-6">
            {/* Basic Information Card */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="mb-6">
                <h3 className="text-gray-900 mb-1">Basic Information</h3>
                <p className="text-sm text-gray-500">Set your hotel's main information that will be displayed to guests.</p>
              </div>

              <div className="space-y-4">
                {/* Hotel Name */}
                <div>
                  <label className="block text-sm text-gray-700 mb-2">
                    Hotel Name<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.hotelName}
                    onChange={(e) => handleInputChange('hotelName', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                    placeholder="Sophia Williams"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm text-gray-700 mb-2">
                    Description<span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <textarea
                      value={formData.description}
                      onChange={(e) => {
                        if (e.target.value.length <= maxDescriptionLength) {
                          handleInputChange('description', e.target.value);
                        }
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent resize-none h-24"
                      placeholder="Placeholder text..."
                    />
                    <div className="absolute bottom-2 right-3 text-xs text-gray-400">
                      {descriptionLength}/{maxDescriptionLength}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Location Card */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="mb-6">
                <h3 className="text-gray-900 mb-1">Location</h3>
                <p className="text-sm text-gray-500">Set your hotel's address and location details.</p>
              </div>

              <div className="space-y-4">
                {/* Street Address */}
                <div>
                  <label className="block text-sm text-gray-700 mb-2">
                    Street Address<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.streetAddress}
                    onChange={(e) => handleInputChange('streetAddress', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                    placeholder="Sophia Williams"
                  />
                </div>

                {/* City and State */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-700 mb-2">
                      City<span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => handleInputChange('city', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                      placeholder="Sophia Williams"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-700 mb-2">
                      State<span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.state}
                      onChange={(e) => handleInputChange('state', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                      placeholder="Sophia Williams"
                    />
                  </div>
                </div>

                {/* Country and Postal Code */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-700 mb-2">
                      Country<span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.country}
                      onChange={(e) => handleInputChange('country', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                      placeholder="Sophia Williams"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-700 mb-2">
                      Postal Code<span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.postalCode}
                      onChange={(e) => handleInputChange('postalCode', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                      placeholder="Sophia Williams"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Contact Information Card */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="mb-6">
                <h3 className="text-gray-900 mb-1">Contact Information</h3>
                <p className="text-sm text-gray-500">Set your hotel's contact details for guests and partners.</p>
              </div>

              <div className="space-y-4">
                {/* Phone Number and Email - Side by Side */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-700 mb-2">
                      Phone Number<span className="text-red-500">*</span>
                    </label>
                    <div className="flex gap-2">
                      <div className="relative">
                        <button className="w-20 h-10 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent flex items-center gap-1 cursor-pointer hover:bg-gray-50">
                          <span className="text-lg">🇺🇸</span>
                          <span className="text-sm text-gray-700">{contactData.phoneCountryCode}</span>
                          <ChevronDown className="w-3 h-3 text-gray-500 ml-auto" />
                        </button>
                      </div>
                      <input
                        type="tel"
                        value={contactData.phoneNumber}
                        onChange={(e) => handleContactChange('phoneNumber', e.target.value)}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                        placeholder="(555) 000-0000"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-gray-700 mb-2">
                      Email<span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={contactData.email}
                      onChange={(e) => handleContactChange('email', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                      placeholder="Sophia Williams"
                    />
                  </div>
                </div>

                {/* Street Address */}
                <div>
                  <label className="block text-sm text-gray-700 mb-2">
                    Street Address<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={contactData.contactStreetAddress}
                    onChange={(e) => handleContactChange('contactStreetAddress', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                    placeholder="Sophia Williams"
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-center gap-3 mt-6">
              <Button
                variant="outline"
                onClick={handleDiscard}
                className="cursor-pointer h-10 px-8"
              >
                Discard
              </Button>
              <Button
                onClick={handleApplyChanges}
                className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-10 px-8"
              >
                Apply Changes
              </Button>
            </div>
          </div>

          {/* Right Side - Preview */}
          <div className="w-80">
            <div className="bg-white border border-gray-200 rounded-lg p-6 sticky top-6">
              <h3 className="text-gray-900 mb-6">Hotel Preview</h3>

              {/* Upload Photo */}
              <div className="mb-6">
                <div className="w-full h-40 bg-gray-100 rounded-lg flex items-center justify-center border-2 border-dashed border-gray-300 cursor-pointer hover:bg-gray-50 transition-colors">
                  <div className="text-center">
                    <Upload className="w-6 h-6 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-600">Upload Photo</p>
                  </div>
                </div>
              </div>

              {/* Hotel Name */}
              <h4 className="text-gray-900 mb-2">Hotel Name</h4>

              {/* Description */}
              <p className="text-xs text-gray-600 mb-4">
                A luxury hotel offering premium accommodations and services in the heart of the city.
              </p>

              {/* Contact Information */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-gray-500" />
                  <span className="text-xs text-gray-600">Sophia Williams</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-gray-500" />
                  <span className="text-xs text-gray-600">Sophia Williams</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-gray-500" />
                  <span className="text-xs text-gray-600">Sophia Williams</span>
                </div>
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-gray-500" />
                  <span className="text-xs text-gray-600">Sophia Williams</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Room type & Rate Tab */}
      {activeTab === 'Room type & Rate' && (
        <div>
          {/* Sub Tabs */}
          <div className="flex gap-8 border-b border-gray-200 mb-6">
            <button
              onClick={() => setRoomTypeSubTab('Room type')}
              className={`pb-3 text-sm relative cursor-pointer ${
                roomTypeSubTab === 'Room type'
                  ? 'text-brand'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Room type
              {roomTypeSubTab === 'Room type' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
              )}
            </button>
            <button
              onClick={() => setRoomTypeSubTab('Rate')}
              className={`pb-3 text-sm relative cursor-pointer ${
                roomTypeSubTab === 'Rate'
                  ? 'text-brand'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Rate
              {roomTypeSubTab === 'Rate' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
              )}
            </button>
            <button
              onClick={() => setRoomTypeSubTab('Cancellation policies')}
              className={`pb-3 text-sm relative cursor-pointer ${
                roomTypeSubTab === 'Cancellation policies'
                  ? 'text-brand'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Cancellation policies
              {roomTypeSubTab === 'Cancellation policies' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
              )}
            </button>
            <button
              onClick={() => setRoomTypeSubTab('Meals')}
              className={`pb-3 text-sm relative cursor-pointer ${
                roomTypeSubTab === 'Meals'
                  ? 'text-brand'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Meals
              {roomTypeSubTab === 'Meals' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />
              )}
            </button>
          </div>

          {/* Room type Sub Tab */}
          {roomTypeSubTab === 'Room type' && (
            <div>
              {/* Search and Add Button */}
              <div className="flex items-center justify-between mb-6">
                <div className="relative w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                  />
                </div>
                <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-10">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Room type
                </Button>
              </div>

              {/* Table */}
              <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Room Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Number of rooms added
                      </th>
                      <th className="px-6 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {[1, 2, 3, 4, 5, 6].map((item, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900">
                          Executive deluxe
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          10
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                              <Eye className="w-4 h-4 text-gray-500" />
                            </button>
                            <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                              <Trash2 className="w-4 h-4 text-gray-500" />
                            </button>
                            <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                              <Pencil className="w-4 h-4 text-gray-500" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Rate Sub Tab */}
          {roomTypeSubTab === 'Rate' && (
            <div>
              {/* Search and Action Buttons */}
              <div className="flex items-center justify-between mb-6">
                <div className="relative w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <button className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 cursor-pointer flex items-center gap-2">
                    Rate Type
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  </button>
                  <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-10">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Room Rate
                  </Button>
                </div>
              </div>

              {/* Table */}
              <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Room Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Rate Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Rate Per Night
                      </th>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Charge Per Extra Adult
                      </th>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Meals
                      </th>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Cancellation Policy
                      </th>
                      <th className="px-6 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {[
                      { meals: 'Breakfast', policy: 'Flexible' },
                      { meals: 'Half board', policy: 'Strict' },
                      { meals: 'All inclusive', policy: 'Non-refundable' },
                      { meals: 'No meals', policy: 'Flexible' },
                      { meals: 'Breakfast', policy: 'Flexible' },
                      { meals: 'Breakfast', policy: 'Flexible' },
                    ].map((item, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900">
                          Executive deluxe
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          Standard
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          $300.00
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          $30.00
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {item.meals}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {item.policy}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                              <Trash2 className="w-4 h-4 text-gray-500" />
                            </button>
                            <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                              <Pencil className="w-4 h-4 text-gray-500" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Cancellation policies Sub Tab */}
          {roomTypeSubTab === 'Cancellation policies' && (
            <div>
              {/* Search and Add Button */}
              <div className="flex items-center justify-between mb-6">
                <div className="relative w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                  />
                </div>
                <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-10">
                  <Plus className="w-4 h-4 mr-2" />
                  Add cancellation policy
                </Button>
              </div>

              {/* Table */}
              <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Cancellation Policy
                      </th>
                      <th className="px-6 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {[1, 2, 3, 4, 5, 6].map((item, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900">
                          Flexible
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                              <Trash2 className="w-4 h-4 text-gray-500" />
                            </button>
                            <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                              <Pencil className="w-4 h-4 text-gray-500" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Meals Sub Tab */}
          {roomTypeSubTab === 'Meals' && (
            <div>
              {/* Search and Add Button */}
              <div className="flex items-center justify-between mb-6">
                <div className="relative w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
                  />
                </div>
                <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-10">
                  <Plus className="w-4 h-4 mr-2" />
                  Add meals
                </Button>
              </div>

              {/* Table */}
              <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                        Meals
                      </th>
                      <th className="px-6 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {['No meals', 'Breakfast', 'Half board', 'Full board', 'All inclusive'].map((meal, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {meal}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                              <Trash2 className="w-4 h-4 text-gray-500" />
                            </button>
                            <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                              <Pencil className="w-4 h-4 text-gray-500" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Users Tab */}
      {activeTab === 'Users' && (
        <div>
          {/* Search and Invite Button */}
          <div className="flex items-center justify-between mb-6">
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
              />
            </div>
            <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-10">
              <Plus className="w-4 h-4 mr-2" />
              Invite User
            </Button>
          </div>

          {/* Table */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                    Role
                  </th>
                  <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                    Last Active
                  </th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {[1, 2, 3, 4, 5, 6].map((item, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center text-xs text-gray-700">
                          JB
                        </div>
                        <div>
                          <div className="text-sm text-gray-900">James Brown</div>
                          <div className="text-xs text-gray-500">james@salingue.com</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      Manager
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-pill-success-bg text-pill-success-fg border border-pill-success-line text-xs rounded-full">
                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                        Active
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      2 hours ago
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                          <Trash2 className="w-4 h-4 text-gray-500" />
                        </button>
                        <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                          <Pencil className="w-4 h-4 text-gray-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Roles & Permissions Tab */}
      {activeTab === 'Roles & Permissions' && (
        <div>
          {/* Search and Action Buttons */}
          <div className="flex items-center justify-between mb-6">
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent"
              />
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                className="cursor-pointer h-10"
              >
                Permissions
              </Button>
              <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-10">
                <Plus className="w-4 h-4 mr-2" />
                Add Role
              </Button>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                    Role
                  </th>
                  <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                    Employees
                  </th>
                  <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                    Permission
                  </th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {/* Administrator Row */}
                <tr className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm text-gray-900">
                    Administrator
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    Full access to all settings and functionality
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    10
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 bg-pill-info-bg text-pill-info-fg border border-pill-info-line text-xs rounded-full">
                        Manage users
                      </span>
                      <span className="px-2.5 py-1 bg-pill-info-bg text-pill-info-fg border border-pill-info-line text-xs rounded-full">
                        manage roles
                      </span>
                      <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                        +4 more
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                        <Trash2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                        <Pencil className="w-4 h-4 text-gray-500" />
                      </button>
                    </div>
                  </td>
                </tr>

                {/* Manager Row */}
                <tr className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm text-gray-900">
                    Manager
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    Can manage most hotel operations but limited access to system settings
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    10
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 bg-pill-info-bg text-pill-info-fg border border-pill-info-line text-xs rounded-full">
                        Manage Rates
                      </span>
                      <span className="px-2.5 py-1 bg-pill-info-bg text-pill-info-fg border border-pill-info-line text-xs rounded-full">
                        Manage Rooms
                      </span>
                      <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                        +4 more
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                        <Trash2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                        <Pencil className="w-4 h-4 text-gray-500" />
                      </button>
                    </div>
                  </td>
                </tr>

                {/* Front desk Row */}
                <tr className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm text-gray-900">
                    Front desk
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    Can manage reservations and check-ins/outs
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    10
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 bg-pill-info-bg text-pill-info-fg border border-pill-info-line text-xs rounded-full">
                        Manage Reservations
                      </span>
                      <span className="px-2.5 py-1 bg-pill-info-bg text-pill-info-fg border border-pill-info-line text-xs rounded-full">
                        View Rooms
                      </span>
                      <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                        +4 more
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                        <Trash2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                        <Pencil className="w-4 h-4 text-gray-500" />
                      </button>
                    </div>
                  </td>
                </tr>

                {/* Housekeeping Row */}
                <tr className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm text-gray-900">
                    Housekeeping
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    Can view room status and update cleaning status
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    10
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 bg-pill-info-bg text-pill-info-fg border border-pill-info-line text-xs rounded-full">
                        View Rooms
                      </span>
                      <span className="px-2.5 py-1 bg-pill-info-bg text-pill-info-fg border border-pill-info-line text-xs rounded-full">
                        Update Room Status
                      </span>
                      <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                        +4 more
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                        <Trash2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                        <Pencil className="w-4 h-4 text-gray-500" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* General Settings Tab */}
      {activeTab === 'General Settings' && (
        <div>
          <div className="grid grid-cols-2 gap-6 mb-6">
            {/* Email Notifications Card */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="mb-6">
                <h3 className="text-gray-900 mb-1">Email Notifications</h3>
                <p className="text-sm text-gray-500">Configure which emails are sent to staff members.</p>
              </div>

              <div className="space-y-3">
                {/* New Reservations */}
                <div className="flex items-center justify-between py-3 border-b border-gray-200">
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-gray-500" />
                    <span className="text-sm text-gray-900">New Reservations</span>
                  </div>
                  <button
                    onClick={() => setEmailNotifications(prev => ({ ...prev, newReservations: !prev.newReservations }))}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                      emailNotifications.newReservations ? 'bg-brand' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                        emailNotifications.newReservations ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Cancellations */}
                <div className="flex items-center justify-between py-3 border-b border-gray-200">
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-gray-500" />
                    <span className="text-sm text-gray-900">Cancellations</span>
                  </div>
                  <button
                    onClick={() => setEmailNotifications(prev => ({ ...prev, cancellations: !prev.cancellations }))}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                      emailNotifications.cancellations ? 'bg-brand' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                        emailNotifications.cancellations ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Guest Messages */}
                <div className="flex items-center justify-between py-3 border-b border-gray-200">
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-gray-500" />
                    <span className="text-sm text-gray-900">Guest Messages</span>
                  </div>
                  <button
                    onClick={() => setEmailNotifications(prev => ({ ...prev, guestMessages: !prev.guestMessages }))}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                      emailNotifications.guestMessages ? 'bg-brand' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                        emailNotifications.guestMessages ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Payment Confirmations */}
                <div className="flex items-center justify-between py-3 border-b border-gray-200">
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-gray-500" />
                    <span className="text-sm text-gray-900">Payment Confirmations</span>
                  </div>
                  <button
                    onClick={() => setEmailNotifications(prev => ({ ...prev, paymentConfirmations: !prev.paymentConfirmations }))}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                      emailNotifications.paymentConfirmations ? 'bg-brand' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                        emailNotifications.paymentConfirmations ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* System Updates */}
                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-gray-500" />
                    <span className="text-sm text-gray-900">System Updates</span>
                  </div>
                  <button
                    onClick={() => setEmailNotifications(prev => ({ ...prev, systemUpdates: !prev.systemUpdates }))}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                      emailNotifications.systemUpdates ? 'bg-brand' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                        emailNotifications.systemUpdates ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Language & Region Card */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="mb-6">
                <h3 className="text-gray-900 mb-1">Language & Region</h3>
                <p className="text-sm text-gray-500">Set your preferred language and regional settings.</p>
              </div>

              <div className="space-y-6">
                {/* Default Language */}
                <div>
                  <label className="block text-sm text-gray-700 mb-3">Default Language</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="language"
                        value="English"
                        checked={language === 'English'}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="w-4 h-4 text-brand cursor-pointer"
                      />
                      <span className="text-sm text-gray-900">English</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="language"
                        value="French"
                        checked={language === 'French'}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="w-4 h-4 text-brand cursor-pointer"
                      />
                      <span className="text-sm text-gray-900">French</span>
                    </label>
                  </div>
                </div>

                {/* Currency Format */}
                <div>
                  <label className="block text-sm text-gray-700 mb-3">Currency Format</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="currency"
                        value="GHS"
                        checked={currency === 'GHS'}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="w-4 h-4 text-brand cursor-pointer"
                      />
                      <span className="text-sm text-gray-900">GHS (₵)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="currency"
                        value="USD"
                        checked={currency === 'USD'}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="w-4 h-4 text-brand cursor-pointer"
                      />
                      <span className="text-sm text-gray-900">USD ($)</span>
                    </label>
                  </div>
                </div>

                {/* Date Format */}
                <div>
                  <label className="block text-sm text-gray-700 mb-3">Date Format</label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="dateFormat"
                        value="MM/DD/YYYY"
                        checked={dateFormat === 'MM/DD/YYYY'}
                        onChange={(e) => setDateFormat(e.target.value)}
                        className="w-4 h-4 text-brand cursor-pointer"
                      />
                      <span className="text-sm text-gray-900">MM/DD/YYYY</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="dateFormat"
                        value="DD/MM/YYYY"
                        checked={dateFormat === 'DD/MM/YYYY'}
                        onChange={(e) => setDateFormat(e.target.value)}
                        className="w-4 h-4 text-brand cursor-pointer"
                      />
                      <span className="text-sm text-gray-900">DD/MM/YYYY</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="dateFormat"
                        value="YYYY-MM-DD"
                        checked={dateFormat === 'YYYY-MM-DD'}
                        onChange={(e) => setDateFormat(e.target.value)}
                        className="w-4 h-4 text-brand cursor-pointer"
                      />
                      <span className="text-sm text-gray-900">YYYY-MM-DD</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Guest Communication Card */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="mb-6">
                <h3 className="text-gray-900 mb-1">Guest Communication</h3>
                <p className="text-sm text-gray-500">Set up messaging and communication preferences.</p>
              </div>

              <div className="space-y-3">
                {/* Automatic Messages */}
                <div className="flex items-start justify-between py-3 border-b border-gray-200">
                  <div className="flex items-start gap-3">
                    <MessageSquare className="w-5 h-5 text-gray-500 mt-0.5" />
                    <div>
                      <div className="text-sm text-gray-900 mb-0.5">Automatic Messages</div>
                      <div className="text-xs text-gray-500">Send pre-arrival and welcome messages</div>
                    </div>
                  </div>
                  <button
                    onClick={() => setGuestCommunication(prev => ({ ...prev, automaticMessages: !prev.automaticMessages }))}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer flex-shrink-0 ${
                      guestCommunication.automaticMessages ? 'bg-brand' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                        guestCommunication.automaticMessages ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* SMS Notifications */}
                <div className="flex items-start justify-between py-3">
                  <div className="flex items-start gap-3">
                    <MessageSquare className="w-5 h-5 text-gray-500 mt-0.5" />
                    <div>
                      <div className="text-sm text-gray-900 mb-0.5">SMS Notifications</div>
                      <div className="text-xs text-gray-500">Send text messages for important updates</div>
                    </div>
                  </div>
                  <button
                    onClick={() => setGuestCommunication(prev => ({ ...prev, smsNotifications: !prev.smsNotifications }))}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer flex-shrink-0 ${
                      guestCommunication.smsNotifications ? 'bg-brand' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${
                        guestCommunication.smsNotifications ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Data Management Card */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="mb-6">
                <h3 className="text-gray-900 mb-1">Data Management</h3>
                <p className="text-sm text-gray-500">Manage your hotel data and exports.</p>
              </div>

              <div className="space-y-6">
                {/* Export Data */}
                <div>
                  <label className="block text-sm text-gray-700 mb-3">Export Data</label>
                  <div className="flex gap-3">
                    <button className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 cursor-pointer">
                      Reservations
                    </button>
                    <button className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 cursor-pointer">
                      Guests
                    </button>
                    <button className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 cursor-pointer">
                      Financials
                    </button>
                  </div>
                </div>

                {/* Danger Zone */}
                <div>
                  <label className="block text-sm text-red-600 mb-3">Danger Zone</label>
                  <button className="px-4 py-2 border border-red-300 rounded-lg text-sm text-red-600 hover:bg-red-50 cursor-pointer">
                    Delete Account
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={handleDiscard}
              className="cursor-pointer h-10 px-8"
            >
              Discard
            </Button>
            <Button
              onClick={handleApplyChanges}
              className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-10 px-8"
            >
              Apply Changes
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}