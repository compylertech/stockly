// @ts-nocheck
import { useState } from 'react';
import svgPaths from '../imports/svg-4v5sllyn3o';
import { X } from 'lucide-react';

interface AddStaffFormProps {
  onClose?: () => void;
}

const countryOptions = [
  { code: '+1', name: 'United States', flag: 'us' },
  { code: '+44', name: 'United Kingdom', flag: 'gb' },
  { code: '+91', name: 'India', flag: 'in' },
  { code: '+86', name: 'China', flag: 'cn' },
  { code: '+81', name: 'Japan', flag: 'jp' },
  { code: '+49', name: 'Germany', flag: 'de' },
  { code: '+33', name: 'France', flag: 'fr' },
  { code: '+234', name: 'Nigeria', flag: 'ng' },
];

export default function AddStaffForm({ onClose }: AddStaffFormProps) {
  const [formData, setFormData] = useState({
    role: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    hireDate: '',
    idProof: null as File | null,
    passportPicture: null as File | null,
    address: '',
  });
  const [selectedCountry, setSelectedCountry] = useState(countryOptions[0]);
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);

  const handleSubmit = () => {
    // Handle form submission
    console.log('Form submitted:', formData);
    onClose?.();
  };

  return (
    <div className="bg-white flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-line px-5 py-5 flex items-center justify-between shrink-0">
        <h2 className="font-ui font-medium text-[18px] text-ink tracking-[-0.27px]">
          Add Staff
        </h2>
        <button
          onClick={onClose}
          className="p-0.5 hover:bg-gray-100 rounded cursor-pointer transition-colors"
        >
          <X className="w-5 h-5 text-ink-muted" />
        </button>
      </div>

      {/* Form Content */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="border border-line rounded-xl p-4">
          <div className="flex flex-col gap-6">
            {/* Role Dropdown */}
            <div className="flex flex-col gap-1">
              <label className="font-ui font-medium text-sm text-ink tracking-[-0.084px]">
                Role
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="bg-white border border-line rounded-[10px] px-3 py-2.5 text-sm text-ink-muted font-ui tracking-[-0.084px] cursor-pointer"
              >
                <option value="">Select</option>
                <option value="manager">Manager</option>
                <option value="receptionist">Receptionist</option>
                <option value="housekeeper">Housekeeper</option>
                <option value="maintenance">Maintenance</option>
                <option value="chef">Chef</option>
              </select>
            </div>

            {/* First Name */}
            <div className="flex flex-col gap-1">
              <label className="font-ui font-medium text-sm text-ink tracking-[-0.084px]">
                First Name
              </label>
              <input
                type="text"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                placeholder="Select"
                className="bg-white border border-line rounded-[10px] px-3 py-2.5 text-sm text-ink font-ui tracking-[-0.084px] placeholder:text-ink-subtle"
              />
            </div>

            {/* Last Name */}
            <div className="flex flex-col gap-1">
              <label className="font-ui font-medium text-sm text-ink tracking-[-0.084px]">
                Last Name
              </label>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                placeholder="Select"
                className="bg-white border border-line rounded-[10px] px-3 py-2.5 text-sm text-ink font-ui tracking-[-0.084px] placeholder:text-ink-subtle"
              />
            </div>

            {/* Email */}
            <div className="flex flex-col gap-1">
              <label className="font-ui font-medium text-sm text-ink tracking-[-0.084px]">
                Email
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="hello@alignui.com"
                className="bg-white border border-line rounded-[10px] px-3 py-2.5 text-sm text-ink font-ui tracking-[-0.084px] placeholder:text-ink-subtle"
              />
            </div>

            {/* Phone Number */}
            <div className="flex flex-col gap-1">
              <label className="font-ui font-medium text-sm text-ink tracking-[-0.084px]">
                Phone Number
              </label>
              <div className="relative">
                <div className="flex bg-white border border-line rounded-[10px] overflow-hidden">
                  <div
                    className="flex items-center gap-2 px-2.5 py-2.5 border-r border-line cursor-pointer hover:bg-gray-50"
                    onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 20 20">
                      <g clipPath="url(#clip0_us)">
                        <path d={svgPaths.p25566600} fill="#F0F0F0" />
                        <g>
                          <path d={svgPaths.p68f7400} fill="#D80027" />
                          <path d={svgPaths.p274c6e00} fill="#D80027" />
                          <path d={svgPaths.p939ec00} fill="#D80027" />
                          <path d={svgPaths.p3a7a840} fill="#D80027" />
                        </g>
                        <path d={svgPaths.p1d971a00} fill="#0052B4" />
                      </g>
                      <defs>
                        <clipPath id="clip0_us">
                          <rect fill="white" height="20" width="20" />
                        </clipPath>
                      </defs>
                    </svg>
                    <span className="text-sm text-ink font-ui">
                      {selectedCountry.code}
                    </span>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 20 20">
                      <path d={svgPaths.p2c6f4a00} fill="#525866" />
                    </svg>
                  </div>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="(555) 000-0000"
                    className="flex-1 px-3 py-2.5 text-sm text-ink font-ui tracking-[-0.084px] placeholder:text-ink-subtle border-0 outline-none"
                  />
                </div>
                {isCountryDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setIsCountryDropdownOpen(false)}
                    />
                    <div className="absolute z-20 bg-white border border-line rounded-[10px] mt-1 w-full max-h-60 overflow-y-auto">
                      {countryOptions.map((country) => (
                        <div
                          key={country.code}
                          className="flex items-center gap-2 px-2.5 py-2.5 cursor-pointer hover:bg-gray-50"
                          onClick={() => {
                            setSelectedCountry(country);
                            setIsCountryDropdownOpen(false);
                          }}
                        >
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 20 20">
                            <g clipPath={`url(#clip0_${country.flag})`}>
                              <path d={svgPaths.p25566600} fill="#F0F0F0" />
                              <g>
                                <path d={svgPaths.p68f7400} fill="#D80027" />
                                <path d={svgPaths.p274c6e00} fill="#D80027" />
                                <path d={svgPaths.p939ec00} fill="#D80027" />
                                <path d={svgPaths.p3a7a840} fill="#D80027" />
                              </g>
                              <path d={svgPaths.p1d971a00} fill="#0052B4" />
                            </g>
                            <defs>
                              <clipPath id={`clip0_${country.flag}`}>
                                <rect fill="white" height="20" width="20" />
                              </clipPath>
                            </defs>
                          </svg>
                          <span className="text-sm text-ink font-ui flex-1">
                            {country.name}
                          </span>
                          <span className="text-sm text-ink-muted font-ui">
                            {country.code}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Hire Date */}
            <div className="flex flex-col gap-1">
              <label className="font-ui font-medium text-sm text-ink tracking-[-0.084px]">
                Hire Date
              </label>
              <input
                type="text"
                value={formData.hireDate}
                onChange={(e) => setFormData({ ...formData, hireDate: e.target.value })}
                placeholder="DD / MM / YYYY"
                className="bg-white border border-line rounded-[10px] px-3 py-2.5 text-sm text-ink font-ui tracking-[-0.084px] placeholder:text-ink-subtle"
              />
            </div>

            {/* ID Proof */}
            <div className="flex flex-col gap-1">
              <label className="font-ui font-medium text-sm text-ink tracking-[-0.084px]">
                ID Proof
              </label>
              <div className="flex bg-white border border-line rounded-[10px] overflow-hidden">
                <input
                  type="text"
                  placeholder="Select file"
                  readOnly
                  value={formData.idProof?.name || ''}
                  className="flex-1 px-3 py-2.5 text-sm text-ink font-ui tracking-[-0.084px] placeholder:text-ink-subtle border-0 outline-none"
                />
                <label className="flex items-center justify-center px-2.5 py-2.5 border-l border-line cursor-pointer hover:bg-gray-50">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 20 20">
                    <g clipPath="url(#clip0_upload)">
                      <path d={svgPaths.p2d5be700} fill="#525866" />
                    </g>
                    <defs>
                      <clipPath id="clip0_upload">
                        <rect fill="white" height="20" width="20" />
                      </clipPath>
                    </defs>
                  </svg>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => setFormData({ ...formData, idProof: e.target.files?.[0] || null })}
                  />
                </label>
              </div>
            </div>

            {/* Passport Picture */}
            <div className="flex flex-col gap-1">
              <label className="font-ui font-medium text-sm text-ink tracking-[-0.084px]">
                Passport Picture
              </label>
              <div className="flex bg-white border border-line rounded-[10px] overflow-hidden">
                <input
                  type="text"
                  placeholder="Select file"
                  readOnly
                  value={formData.passportPicture?.name || ''}
                  className="flex-1 px-3 py-2.5 text-sm text-ink font-ui tracking-[-0.084px] placeholder:text-ink-subtle border-0 outline-none"
                />
                <label className="flex items-center justify-center px-2.5 py-2.5 border-l border-line cursor-pointer hover:bg-gray-50">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 20 20">
                    <g clipPath="url(#clip0_upload2)">
                      <path d={svgPaths.p2d5be700} fill="#525866" />
                    </g>
                    <defs>
                      <clipPath id="clip0_upload2">
                        <rect fill="white" height="20" width="20" />
                      </clipPath>
                    </defs>
                  </svg>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => setFormData({ ...formData, passportPicture: e.target.files?.[0] || null })}
                  />
                </label>
              </div>
            </div>

            {/* Address */}
            <div className="flex flex-col gap-1">
              <label className="font-ui font-medium text-sm text-ink tracking-[-0.084px]">
                Address
              </label>
              <div className="relative">
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Placeholder text..."
                  maxLength={200}
                  rows={3}
                  className="w-full bg-white border border-line rounded-xl px-3 py-2.5 text-sm text-ink font-ui tracking-[-0.084px] placeholder:text-ink-subtle resize-none"
                />
                <div className="flex items-center justify-end gap-1.5 mt-2 px-3">
                  <span className="text-[11px] text-ink-subtle font-ui uppercase tracking-wider">
                    {formData.address.length}/200
                  </span>
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 12 12">
                    <path d={svgPaths.p20c3d500} stroke="#99A0AE" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white border-t border-line px-5 py-5 flex gap-4 shrink-0">
        <button
          onClick={onClose}
          className="flex-1 bg-white border border-line rounded-[10px] px-4 py-2.5 text-sm text-ink-muted font-ui tracking-[-0.084px] hover:bg-gray-50 transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          className="flex-1 bg-brand rounded-[10px] px-4 py-2.5 text-sm text-white font-ui tracking-[-0.084px] hover:bg-brand/90 transition-colors cursor-pointer"
        >
          Add Staff
        </button>
      </div>
    </div>
  );
}