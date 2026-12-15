// @ts-nocheck
import { useState } from 'react';
import { useNavigate, useParams } from '../../compat/router';
import { ChevronLeft, Upload } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Checkbox } from '../components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';

export default function RoomDetails() {
  const navigate = useNavigate();
  const { roomId } = useParams();

  const [floor, setFloor] = useState('4');
  const [roomNumber, setRoomNumber] = useState('100');
  const [roomType, setRoomType] = useState('Standard');
  const [availabilityStatus, setAvailabilityStatus] = useState('Available');
  const [roomStatus, setRoomStatus] = useState('Cleaned');

  // Guest details
  const [fullName, setFullName] = useState('Aduwa Sarfo');
  const [email, setEmail] = useState('e@gmail.com');
  const [phoneCode, setPhoneCode] = useState('+233');
  const [phoneNumber, setPhoneNumber] = useState('(024) 890-8957');
  const [address, setAddress] = useState('Accra Ghana');

  // Amenities
  const [amenities, setAmenities] = useState({
    shower: true,
    tv: true,
    ac: true,
    refrigerator: true,
    balcony: true,
    tableAndChair: true,
    internet: false,
  });

  const roomImages = [
    'https://images.unsplash.com/photo-1731336478850-6bce7235e320?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxsdXh1cnklMjBob3RlbCUyMHJvb20lMjBiZWR8ZW58MXx8fHwxNzY0Njg5OTQ5fDA&ixlib=rb-4.1.0&q=80&w=1080',
    'https://images.unsplash.com/photo-1761353854312-a5df7c9d3bf5?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxob3RlbCUyMGJhdGhyb29tJTIwYW1lbml0aWVzfGVufDF8fHx8MTc2NDY4OTk0OXww&ixlib=rb-4.1.0&q=80&w=1080',
    'https://images.unsplash.com/photo-1631773022853-905dfbd2cdf8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxob3RlbCUyMGJhdGh0dWJ8ZW58MXx8fHwxNzY0Njg5OTQ5fDA&ixlib=rb-4.1.0&q=80&w=1080',
    'https://images.unsplash.com/photo-1557346817-0fa9ee43e5ab?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxob3RlbCUyMGZ1cm5pdHVyZSUyMGNhYmluZXR8ZW58MXx8fHwxNzY0Njg5OTUwfDA&ixlib=rb-4.1.0&q=80&w=1080',
    'https://images.unsplash.com/photo-1736697421338-c361795c7191?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxob3RlbCUyMGNsb3NldCUyMHdhcmRyb2JlfGVufDF8fHx8MTc2NDY4OTk1MHww&ixlib=rb-4.1.0&q=80&w=1080',
  ];

  const handleBack = () => {
    navigate('/room-status');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={handleBack}
              className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-gray-900">Delux Suites</h1>
              <p className="text-sm text-gray-600">Room: 001</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-red-50 px-2 py-1 rounded-md">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <span className="text-xs text-red-500">Occupied</span>
            </div>
            <Button
              variant="outline"
              className="border-teal-700 text-teal-700 hover:bg-teal-50 cursor-pointer"
            >
              Change Status
              <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 20 20">
                <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </Button>
            <Button className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">
              More Action
              <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 20 20">
                <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-8 max-w-7xl">
        {/* Room Images */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
          <div className="grid grid-cols-6 gap-6">
            {roomImages.map((image, index) => (
              <div
                key={index}
                className="aspect-square rounded-lg overflow-hidden bg-gray-100"
              >
                <ImageWithFallback
                  src={image}
                  alt={`Room image ${index + 1}`}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
            <div className="aspect-square rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center gap-5 cursor-pointer hover:border-gray-400 hover:bg-gray-50">
              <Upload className="w-6 h-6 text-gray-600" />
              <button className="text-sm text-gray-600 px-2 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50">
                Add image
              </button>
            </div>
          </div>
        </div>

        {/* Room Details */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-gray-900 mb-6">Room Details</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Floor */}
            <div>
              <label className="block text-sm text-gray-900 mb-1">Floor</label>
              <Select value={floor} onValueChange={setFloor}>
                <SelectTrigger className="bg-white border-gray-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1</SelectItem>
                  <SelectItem value="2">2</SelectItem>
                  <SelectItem value="3">3</SelectItem>
                  <SelectItem value="4">4</SelectItem>
                  <SelectItem value="5">5</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Room Number */}
            <div>
              <label className="block text-sm text-gray-900 mb-1">Room Number</label>
              <Input
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="bg-white border-gray-200"
              />
            </div>

            {/* Room Type */}
            <div>
              <label className="block text-sm text-gray-900 mb-1">Room Type</label>
              <Select value={roomType} onValueChange={setRoomType}>
                <SelectTrigger className="bg-white border-gray-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Standard">Standard</SelectItem>
                  <SelectItem value="Deluxe">Deluxe</SelectItem>
                  <SelectItem value="Suite">Suite</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Availability Status */}
            <div>
              <label className="block text-sm text-gray-900 mb-1">Availability status</label>
              <Select value={availabilityStatus} onValueChange={setAvailabilityStatus}>
                <SelectTrigger className="bg-white border-gray-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Available">Available</SelectItem>
                  <SelectItem value="Occupied">Occupied</SelectItem>
                  <SelectItem value="Maintenance">Maintenance</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Room Status */}
          <div className="mt-6">
            <label className="block text-sm text-gray-900 mb-1">Room status</label>
            <div className="max-w-xs">
              <Select value={roomStatus} onValueChange={setRoomStatus}>
                <SelectTrigger className="bg-white border-gray-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cleaned">Cleaned</SelectItem>
                  <SelectItem value="Dirty">Dirty</SelectItem>
                  <SelectItem value="Cleaning">Cleaning</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Room Amenities */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-gray-900 mb-6">Room Amenities</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-center gap-2">
              <Checkbox
                id="shower"
                checked={amenities.shower}
                onCheckedChange={(checked) =>
                  setAmenities({ ...amenities, shower: checked as boolean })
                }
                className="data-[state=checked]:bg-teal-700 data-[state=checked]:border-teal-700"
              />
              <label htmlFor="shower" className="text-sm text-gray-700 cursor-pointer">
                Shower
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="ac"
                checked={amenities.ac}
                onCheckedChange={(checked) =>
                  setAmenities({ ...amenities, ac: checked as boolean })
                }
                className="data-[state=checked]:bg-teal-700 data-[state=checked]:border-teal-700"
              />
              <label htmlFor="ac" className="text-sm text-gray-700 cursor-pointer">
                AC
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="balcony"
                checked={amenities.balcony}
                onCheckedChange={(checked) =>
                  setAmenities({ ...amenities, balcony: checked as boolean })
                }
                className="data-[state=checked]:bg-teal-700 data-[state=checked]:border-teal-700"
              />
              <label htmlFor="balcony" className="text-sm text-gray-700 cursor-pointer">
                Balcony
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="internet"
                checked={amenities.internet}
                onCheckedChange={(checked) =>
                  setAmenities({ ...amenities, internet: checked as boolean })
                }
                className="data-[state=checked]:bg-teal-700 data-[state=checked]:border-teal-700"
              />
              <label htmlFor="internet" className="text-sm text-gray-700 cursor-pointer">
                Internet
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="tv"
                checked={amenities.tv}
                onCheckedChange={(checked) =>
                  setAmenities({ ...amenities, tv: checked as boolean })
                }
                className="data-[state=checked]:bg-teal-700 data-[state=checked]:border-teal-700"
              />
              <label htmlFor="tv" className="text-sm text-gray-700 cursor-pointer">
                TV
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="refrigerator"
                checked={amenities.refrigerator}
                onCheckedChange={(checked) =>
                  setAmenities({ ...amenities, refrigerator: checked as boolean })
                }
                className="data-[state=checked]:bg-teal-700 data-[state=checked]:border-teal-700"
              />
              <label htmlFor="refrigerator" className="text-sm text-gray-700 cursor-pointer">
                Refrigerator
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="tableAndChair"
                checked={amenities.tableAndChair}
                onCheckedChange={(checked) =>
                  setAmenities({ ...amenities, tableAndChair: checked as boolean })
                }
                className="data-[state=checked]:bg-teal-700 data-[state=checked]:border-teal-700"
              />
              <label htmlFor="tableAndChair" className="text-sm text-gray-700 cursor-pointer">
                Table and chair
              </label>
            </div>
          </div>
        </div>

        {/* Guest Details */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-gray-900 mb-6">Guest Details</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Full Name */}
            <div>
              <label className="block text-sm text-gray-900 mb-1">Full name</label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="bg-white border-gray-200"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm text-gray-900 mb-1">Email</label>
              <Input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-white border-gray-200"
              />
            </div>

            {/* Phone Number */}
            <div>
              <label className="block text-sm text-gray-900 mb-1">Phone number</label>
              <div className="flex gap-2">
                <Select value={phoneCode} onValueChange={setPhoneCode}>
                  <SelectTrigger className="w-24 bg-white border-gray-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="+233">+233</SelectItem>
                    <SelectItem value="+1">+1</SelectItem>
                    <SelectItem value="+44">+44</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="flex-1 bg-white border-gray-200"
                />
              </div>
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm text-gray-900 mb-1">Address</label>
              <div className="relative">
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={200}
                  className="bg-white border-gray-200"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                  0/200
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
