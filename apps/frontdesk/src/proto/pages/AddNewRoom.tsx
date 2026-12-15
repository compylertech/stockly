// @ts-nocheck
import { useNavigate } from "../../compat/router";
import { ArrowLeft, Upload } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Checkbox } from "../components/ui/checkbox";
import { useState } from "react";

export default function AddNewRoom() {
  const navigate = useNavigate();
  const [roomData, setRoomData] = useState({
    floor: "",
    roomNumber: "",
    roomType: "",
    availabilityStatus: "Available",
    roomStatus: "Cleaned",
    amenities: {
      shower: true,
      tv: true,
      ac: true,
      refrigerator: true,
      balcony: true,
      internet: false,
      tableAndChair: false,
    },
  });

  const handleSave = () => {
    // Handle save logic here
    console.log("Saving room data:", roomData);
    // Navigate back to room status page
    navigate("/room-status");
  };

  const handleCancel = () => {
    navigate("/room-status");
  };

  const toggleAmenity = (amenity: keyof typeof roomData.amenities) => {
    setRoomData({
      ...roomData,
      amenities: {
        ...roomData.amenities,
        [amenity]: !roomData.amenities[amenity],
      },
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header with back button and title */}
      <div className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 sm:px-6 h-[72px] flex items-center">
        <div className="flex items-center justify-between w-full">
          {/* Left side - Back button and title */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/room-status")}
              className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-gray-100 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-gray-900">Add New Room</h1>
              <p className="text-sm text-gray-500">Room: 001</p>
            </div>
          </div>

          {/* Right side - Action buttons */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleCancel}
              className="cursor-pointer h-9"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
            >
              Save
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-4 sm:p-6 max-w-7xl mx-auto">
        {/* Image Upload Section */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 flex flex-col items-center justify-center cursor-pointer hover:border-gray-400 transition-colors">
            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
              <Upload className="w-6 h-6 text-gray-400" />
            </div>
            <p className="text-sm text-gray-500">Add Image</p>
          </div>
        </div>

        {/* Room Details Section */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h2 className="text-gray-900 mb-6">Room Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Floor */}
            <div className="space-y-2">
              <Label htmlFor="floor" className="text-sm text-gray-700">
                Floor
              </Label>
              <Select
                value={roomData.floor}
                onValueChange={(value) =>
                  setRoomData({ ...roomData, floor: value })
                }
              >
                <SelectTrigger id="floor" className="cursor-pointer">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1st Floor</SelectItem>
                  <SelectItem value="2">2nd Floor</SelectItem>
                  <SelectItem value="3">3rd Floor</SelectItem>
                  <SelectItem value="4">4th Floor</SelectItem>
                  <SelectItem value="5">5th Floor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Room Number */}
            <div className="space-y-2">
              <Label htmlFor="roomNumber" className="text-sm text-gray-700">
                Room Number
              </Label>
              <Input
                id="roomNumber"
                placeholder="##"
                value={roomData.roomNumber}
                onChange={(e) =>
                  setRoomData({ ...roomData, roomNumber: e.target.value })
                }
                className="cursor-text"
              />
            </div>

            {/* Room Type */}
            <div className="space-y-2">
              <Label htmlFor="roomType" className="text-sm text-gray-700">
                Room Type
              </Label>
              <Select
                value={roomData.roomType}
                onValueChange={(value) =>
                  setRoomData({ ...roomData, roomType: value })
                }
              >
                <SelectTrigger id="roomType" className="cursor-pointer">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="single">Single Room</SelectItem>
                  <SelectItem value="double">Double Room</SelectItem>
                  <SelectItem value="suite">Suite</SelectItem>
                  <SelectItem value="deluxe">Deluxe Room</SelectItem>
                  <SelectItem value="presidential">Presidential Suite</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Availability Status */}
            <div className="space-y-2">
              <Label htmlFor="availabilityStatus" className="text-sm text-gray-700">
                Availability status
              </Label>
              <Select
                value={roomData.availabilityStatus}
                onValueChange={(value) =>
                  setRoomData({ ...roomData, availabilityStatus: value })
                }
              >
                <SelectTrigger id="availabilityStatus" className="cursor-pointer">
                  <SelectValue placeholder="Available" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Available">Available</SelectItem>
                  <SelectItem value="Occupied">Occupied</SelectItem>
                  <SelectItem value="Reserved">Reserved</SelectItem>
                  <SelectItem value="Under Maintenance">Under Maintenance</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Room Status - Full width on second row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-6">
            <div className="space-y-2">
              <Label htmlFor="roomStatus" className="text-sm text-gray-700">
                Room status
              </Label>
              <Select
                value={roomData.roomStatus}
                onValueChange={(value) =>
                  setRoomData({ ...roomData, roomStatus: value })
                }
              >
                <SelectTrigger id="roomStatus" className="cursor-pointer">
                  <SelectValue placeholder="Cleaned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cleaned">Cleaned</SelectItem>
                  <SelectItem value="Dirty">Dirty</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Inspected">Inspected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Room Amenities Section */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-gray-900 mb-6">Room amenities</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Shower */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="shower"
                checked={roomData.amenities.shower}
                onCheckedChange={() => toggleAmenity("shower")}
                className="cursor-pointer"
              />
              <label
                htmlFor="shower"
                className="text-sm text-gray-700 cursor-pointer"
              >
                Shower
              </label>
            </div>

            {/* AC */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="ac"
                checked={roomData.amenities.ac}
                onCheckedChange={() => toggleAmenity("ac")}
                className="cursor-pointer"
              />
              <label
                htmlFor="ac"
                className="text-sm text-gray-700 cursor-pointer"
              >
                AC
              </label>
            </div>

            {/* Balcony */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="balcony"
                checked={roomData.amenities.balcony}
                onCheckedChange={() => toggleAmenity("balcony")}
                className="cursor-pointer"
              />
              <label
                htmlFor="balcony"
                className="text-sm text-gray-700 cursor-pointer"
              >
                Balcony
              </label>
            </div>

            {/* TV */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="tv"
                checked={roomData.amenities.tv}
                onCheckedChange={() => toggleAmenity("tv")}
                className="cursor-pointer"
              />
              <label
                htmlFor="tv"
                className="text-sm text-gray-700 cursor-pointer"
              >
                TV
              </label>
            </div>

            {/* Refrigerator */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="refrigerator"
                checked={roomData.amenities.refrigerator}
                onCheckedChange={() => toggleAmenity("refrigerator")}
                className="cursor-pointer"
              />
              <label
                htmlFor="refrigerator"
                className="text-sm text-gray-700 cursor-pointer"
              >
                Refrigerator
              </label>
            </div>

            {/* Table and chair */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="tableAndChair"
                checked={roomData.amenities.tableAndChair}
                onCheckedChange={() => toggleAmenity("tableAndChair")}
                className="cursor-pointer"
              />
              <label
                htmlFor="tableAndChair"
                className="text-sm text-gray-700 cursor-pointer"
              >
                Table and chair
              </label>
            </div>

            {/* Internet */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="internet"
                checked={roomData.amenities.internet}
                onCheckedChange={() => toggleAmenity("internet")}
                className="cursor-pointer"
              />
              <label
                htmlFor="internet"
                className="text-sm text-gray-700 cursor-pointer"
              >
                Internet
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
