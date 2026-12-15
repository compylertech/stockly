// @ts-nocheck
import { useState, useEffect } from 'react';
import { useNavigate } from '../../compat/router';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '../components/ui/radio-group';
import { Calendar, Plus, X } from 'lucide-react';

export default function AddNewBooking() {
  const navigate = useNavigate();
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [duration, setDuration] = useState(0);
  const [rooms, setRooms] = useState([{ id: 1, roomType: '', roomNumber: '', numberOfGuests: '' }]);
  const [extraGuest, setExtraGuest] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+233');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Pay Now');
  const [method, setMethod] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [bank, setBank] = useState('');
  const [branch, setBranch] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [network, setNetwork] = useState('');
  const [couponCode, setCouponCode] = useState('');

  const [extras, setExtras] = useState({
    breakfast: false,
    hotTub: false,
    bar: false,
    selfServiceKitchen: false,
    patio: false,
    restaurant: false,
    dryer: false,
    gym: false,
  });

  // Auto-calculate duration when dates change
  const handleCheckInChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newCheckIn = e.target.value;
    setCheckInDate(newCheckIn);
    
    if (newCheckIn && checkOutDate) {
      // Both check-in and check-out are set, calculate duration
      const diff = calculateDuration(newCheckIn, checkOutDate);
      setDuration(diff);
    } else if (newCheckIn && duration > 0) {
      // Check-in and duration are set, calculate check-out
      const checkIn = new Date(newCheckIn);
      const checkOut = new Date(checkIn);
      checkOut.setDate(checkOut.getDate() + duration);
      setCheckOutDate(checkOut.toISOString().split('T')[0]);
    }
  };

  const handleCheckOutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newCheckOut = e.target.value;
    setCheckOutDate(newCheckOut);
    
    if (checkInDate && newCheckOut) {
      // Both check-in and check-out are set, calculate duration
      const diff = calculateDuration(checkInDate, newCheckOut);
      setDuration(diff);
    } else if (newCheckOut && duration > 0) {
      // Check-out and duration are set, calculate check-in
      const checkOut = new Date(newCheckOut);
      const checkIn = new Date(checkOut);
      checkIn.setDate(checkIn.getDate() - duration);
      setCheckInDate(checkIn.toISOString().split('T')[0]);
    }
  };

  const handleDurationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDuration = parseInt(e.target.value) || 0;
    setDuration(newDuration);
    
    if (checkInDate && newDuration > 0) {
      // Check-in and duration are set, calculate check-out
      const checkIn = new Date(checkInDate);
      const checkOut = new Date(checkIn);
      checkOut.setDate(checkOut.getDate() + newDuration);
      setCheckOutDate(checkOut.toISOString().split('T')[0]);
    } else if (checkOutDate && newDuration > 0) {
      // Check-out and duration are set, calculate check-in
      const checkOut = new Date(checkOutDate);
      const checkIn = new Date(checkOut);
      checkIn.setDate(checkIn.getDate() - newDuration);
      setCheckInDate(checkIn.toISOString().split('T')[0]);
    }
  };

  const calculateDuration = (checkIn: string, checkOut: string): number => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const addRoom = () => {
    setRooms([...rooms, { id: rooms.length + 1, roomType: '', roomNumber: '', numberOfGuests: '' }]);
  };

  const removeRoom = (id: number) => {
    if (rooms.length > 1) {
      setRooms(rooms.filter(room => room.id !== id));
    }
  };

  const updateRoom = (id: number, field: string, value: string) => {
    setRooms(rooms.map(room => 
      room.id === id ? { ...room, [field]: value } : room
    ));
  };

  const handleExtrasChange = (extraName: string, checked: boolean) => {
    setExtras({ ...extras, [extraName]: checked });
  };

  const handleReset = () => {
    setCheckInDate('');
    setCheckOutDate('');
    setDuration(0);
    setRooms([{ id: 1, roomType: '', roomNumber: '', numberOfGuests: '' }]);
    setExtraGuest('');
    setFullName('');
    setEmail('');
    setPhoneNumber('');
    setAddress('');
    setPaymentMethod('Pay Now');
    setMethod('');
    setAccountNumber('');
    setBank('');
    setBranch('');
    setMobileNumber('');
    setNetwork('');
    setCouponCode('');
    setExtras({
      breakfast: false,
      hotTub: false,
      bar: false,
      selfServiceKitchen: false,
      patio: false,
      restaurant: false,
      dryer: false,
      gym: false,
    });
  };

  const handleSave = () => {
    // Handle save logic here
    console.log('Saving booking...');
    // You can add your save logic here
  };

  // Listen for events from the page header buttons
  useEffect(() => {
    const handleResetEvent = () => handleReset();
    const handleSaveEvent = () => handleSave();

    window.addEventListener('reset-booking-form', handleResetEvent);
    window.addEventListener('save-booking-form', handleSaveEvent);

    return () => {
      window.removeEventListener('reset-booking-form', handleResetEvent);
      window.removeEventListener('save-booking-form', handleSaveEvent);
    };
  }, []);

  return (
    <div className="p-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Check-in/Duration/Check-out */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label className="text-gray-700 text-sm mb-2 block">Check in</Label>
                <div className="relative">
                  <Input
                    type="date"
                    value={checkInDate}
                    onChange={handleCheckInChange}
                    className="cursor-pointer border border-gray-300"
                    placeholder="DD / MM / YYYY"
                  />
                  <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
              <div>
                <Label className="text-gray-700 text-sm mb-2 block">Check out</Label>
                <div className="relative">
                  <Input
                    type="date"
                    value={checkOutDate}
                    onChange={handleCheckOutChange}
                    className="cursor-pointer border border-gray-300"
                    placeholder="DD / MM / YYYY"
                  />
                  <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
              <div>
                <Label className="text-gray-700 text-sm mb-2 block">Duration (days)</Label>
                <Input
                  type="number"
                  value={duration > 0 ? duration : ''}
                  onChange={handleDurationChange}
                  className="border border-gray-300"
                  placeholder="0"
                  min="1"
                />
              </div>
            </div>
          </div>

          {/* Rooms */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-gray-900">Rooms</h3>
              <Button 
                onClick={addRoom}
                className="cursor-pointer bg-[#E5F0EE] hover:bg-[#D0E5E1] text-[#0E6656] border-0"
                size="sm"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add another room
              </Button>
            </div>
            <div className="space-y-4">
              {rooms.map((room, index) => (
                <div key={room.id} className="grid grid-cols-4 gap-4 items-end">
                  <div>
                    <Label className="text-gray-700 text-sm mb-2 block">Room Type</Label>
                    <Select value={room.roomType} onValueChange={(value) => updateRoom(room.id, 'roomType', value)}>
                      <SelectTrigger className="border border-gray-300">
                        <SelectValue placeholder="Select room type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="single">Single</SelectItem>
                        <SelectItem value="double">Double</SelectItem>
                        <SelectItem value="suite">Suite</SelectItem>
                        <SelectItem value="deluxe">Deluxe</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-gray-700 text-sm mb-2 block">Room Number</Label>
                    <Select value={room.roomNumber} onValueChange={(value) => updateRoom(room.id, 'roomNumber', value)}>
                      <SelectTrigger className="border border-gray-300">
                        <SelectValue placeholder="Select room" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="101">101</SelectItem>
                        <SelectItem value="102">102</SelectItem>
                        <SelectItem value="201">201</SelectItem>
                        <SelectItem value="202">202</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-gray-700 text-sm mb-2 block">Number of Guests</Label>
                    <Input
                      type="number"
                      value={room.numberOfGuests}
                      onChange={(e) => updateRoom(room.id, 'numberOfGuests', e.target.value)}
                      className="border border-gray-300"
                      placeholder="Enter number"
                      min="1"
                    />
                  </div>
                  <div>
                    {rooms.length > 1 && (
                      <Button
                        onClick={() => removeRoom(room.id)}
                        variant="ghost"
                        size="sm"
                        className="cursor-pointer text-red-500 hover:text-red-700 hover:bg-red-50"
                      >
                        <X className="w-4 h-4 mr-2" />
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <Label className="text-gray-700 text-sm mb-2 block">Extra Guest</Label>
              <Input
                type="number"
                value={extraGuest}
                onChange={(e) => setExtraGuest(e.target.value)}
                className="border border-gray-300"
                placeholder="Enter number of extra guests"
                min="0"
              />
            </div>
          </div>

          {/* Guest Information */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Guest Information</h3>
            <div className="space-y-4">
              <div>
                <Label className="text-gray-700 text-sm mb-2 block">Full Name</Label>
                <Input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="border border-gray-300"
                  placeholder="Enter full name"
                />
              </div>
              <div>
                <Label className="text-gray-700 text-sm mb-2 block">Email</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="border border-gray-300"
                  placeholder="Enter email address"
                />
              </div>
              <div>
                <Label className="text-gray-700 text-sm mb-2 block">Phone Number</Label>
                <div className="grid grid-cols-4 gap-2">
                  <Select value={countryCode} onValueChange={setCountryCode}>
                    <SelectTrigger className="border border-gray-300">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="+233">+233</SelectItem>
                      <SelectItem value="+1">+1</SelectItem>
                      <SelectItem value="+44">+44</SelectItem>
                      <SelectItem value="+234">+234</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="col-span-3">
                    <Input
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="border border-gray-300"
                      placeholder="Enter phone number"
                    />
                  </div>
                </div>
              </div>
              <div>
                <Label className="text-gray-700 text-sm mb-2 block">Address</Label>
                <Input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="border border-gray-300"
                  placeholder="Enter address"
                />
              </div>
            </div>
          </div>

          {/* Extras */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Extras</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="breakfast"
                  checked={extras.breakfast}
                  onCheckedChange={(checked) => handleExtrasChange('breakfast', checked as boolean)}
                />
                <Label htmlFor="breakfast" className="cursor-pointer">Breakfast</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="hotTub"
                  checked={extras.hotTub}
                  onCheckedChange={(checked) => handleExtrasChange('hotTub', checked as boolean)}
                />
                <Label htmlFor="hotTub" className="cursor-pointer">Hot Tub</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="bar"
                  checked={extras.bar}
                  onCheckedChange={(checked) => handleExtrasChange('bar', checked as boolean)}
                />
                <Label htmlFor="bar" className="cursor-pointer">Bar</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="selfServiceKitchen"
                  checked={extras.selfServiceKitchen}
                  onCheckedChange={(checked) => handleExtrasChange('selfServiceKitchen', checked as boolean)}
                />
                <Label htmlFor="selfServiceKitchen" className="cursor-pointer">Self Service Kitchen</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="patio"
                  checked={extras.patio}
                  onCheckedChange={(checked) => handleExtrasChange('patio', checked as boolean)}
                />
                <Label htmlFor="patio" className="cursor-pointer">Patio</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="restaurant"
                  checked={extras.restaurant}
                  onCheckedChange={(checked) => handleExtrasChange('restaurant', checked as boolean)}
                />
                <Label htmlFor="restaurant" className="cursor-pointer">Restaurant</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="dryer"
                  checked={extras.dryer}
                  onCheckedChange={(checked) => handleExtrasChange('dryer', checked as boolean)}
                />
                <Label htmlFor="dryer" className="cursor-pointer">Dryer</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="gym"
                  checked={extras.gym}
                  onCheckedChange={(checked) => handleExtrasChange('gym', checked as boolean)}
                />
                <Label htmlFor="gym" className="cursor-pointer">Gym</Label>
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Payment Method</h3>
            <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod}>
              <div className="flex items-center space-x-4 mb-4">
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="Pay Now" id="pay-now" />
                  <Label htmlFor="pay-now" className="cursor-pointer">Pay Now</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="Pay Later" id="pay-later" />
                  <Label htmlFor="pay-later" className="cursor-pointer">Pay Later</Label>
                </div>
              </div>
            </RadioGroup>

            {paymentMethod === 'Pay Now' && (
              <div className="space-y-4">
                <div>
                  <Label className="text-gray-700 text-sm mb-2 block">Method</Label>
                  <Select value={method} onValueChange={setMethod}>
                    <SelectTrigger className="border border-gray-300">
                      <SelectValue placeholder="Select payment method" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bank-transfer">Bank Transfer</SelectItem>
                      <SelectItem value="mobile-money">Mobile Money</SelectItem>
                      <SelectItem value="credit-card">Credit Card</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {method === 'bank-transfer' && (
                  <>
                    <div>
                      <Label className="text-gray-700 text-sm mb-2 block">Account Number</Label>
                      <Input
                        type="text"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        className="border border-gray-300"
                        placeholder="Enter account number"
                      />
                    </div>
                    <div>
                      <Label className="text-gray-700 text-sm mb-2 block">Bank</Label>
                      <Input
                        type="text"
                        value={bank}
                        onChange={(e) => setBank(e.target.value)}
                        className="border border-gray-300"
                        placeholder="Enter bank name"
                      />
                    </div>
                    <div>
                      <Label className="text-gray-700 text-sm mb-2 block">Branch</Label>
                      <Input
                        type="text"
                        value={branch}
                        onChange={(e) => setBranch(e.target.value)}
                        className="border border-gray-300"
                        placeholder="Enter branch"
                      />
                    </div>
                  </>
                )}

                {method === 'mobile-money' && (
                  <>
                    <div>
                      <Label className="text-gray-700 text-sm mb-2 block">Mobile Number</Label>
                      <Input
                        type="tel"
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        className="border border-gray-300"
                        placeholder="Enter mobile number"
                      />
                    </div>
                    <div>
                      <Label className="text-gray-700 text-sm mb-2 block">Network</Label>
                      <Select value={network} onValueChange={setNetwork}>
                        <SelectTrigger className="border border-gray-300">
                          <SelectValue placeholder="Select network" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mtn">MTN</SelectItem>
                          <SelectItem value="vodafone">Vodafone</SelectItem>
                          <SelectItem value="airteltigo">AirtelTigo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Booking Summary */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Booking Summary</h3>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 mb-1">Guest Name</p>
                <p className="text-sm text-gray-900">{fullName || 'Not specified'}</p>
              </div>
              <div className="border-t pt-3">
                <p className="text-sm text-gray-500 mb-1">Check-in</p>
                <p className="text-sm text-gray-900">{checkInDate ? new Date(checkInDate).toLocaleDateString() : 'Not selected'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Check-out</p>
                <p className="text-sm text-gray-900">{checkOutDate ? new Date(checkOutDate).toLocaleDateString() : 'Not selected'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Duration</p>
                <p className="text-sm text-gray-900">{duration > 0 ? `${duration} day${duration > 1 ? 's' : ''}` : 'Not calculated'}</p>
              </div>
              <div className="border-t pt-3">
                <p className="text-sm text-gray-500 mb-1">Rooms</p>
                <p className="text-sm text-gray-900">{rooms.length} room{rooms.length > 1 ? 's' : ''}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Guests</p>
                <p className="text-sm text-gray-900">
                  {rooms.reduce((sum, room) => sum + (parseInt(room.numberOfGuests) || 0), 0) + (parseInt(extraGuest) || 0)} guest{(rooms.reduce((sum, room) => sum + (parseInt(room.numberOfGuests) || 0), 0) + (parseInt(extraGuest) || 0)) !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Coupon Code */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Coupon Code</h3>
            <div className="flex gap-2">
              <Input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                className="border border-gray-300"
                placeholder="Enter coupon code"
              />
              <Button variant="outline" className="cursor-pointer">Apply</Button>
            </div>
          </div>

          {/* Price Summary */}
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Price Summary</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="text-gray-900">GHS 0.00</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Extras</span>
                <span className="text-gray-900">GHS 0.00</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Discount</span>
                <span className="text-gray-900">GHS 0.00</span>
              </div>
              <div className="border-t pt-2 mt-2">
                <div className="flex justify-between">
                  <span className="text-gray-900">Total</span>
                  <span className="text-gray-900">GHS 0.00</span>
                </div>
              </div>
            </div>
          </div>

          {/* Book Room Button */}
          <Button 
            className="w-full bg-teal-700 hover:bg-teal-800 text-white cursor-pointer"
            onClick={handleSave}
          >
            Book Room
          </Button>
        </div>
      </div>
    </div>
  );
}