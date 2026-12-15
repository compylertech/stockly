// @ts-nocheck
import { useState } from 'react';
import { useNavigate } from '../../compat/router';
import { ChevronLeft, Plus } from 'lucide-react';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Button } from '../components/ui/button';

interface TierLevel {
  id: string;
  tierName: string;
  pointsRequired: string;
  perks: string;
}

interface Reward {
  id: string;
  reward: string;
  pointsRequired: string;
}

export default function AddNewProgram() {
  const navigate = useNavigate();
  
  const [programName, setProgramName] = useState('');
  const [description, setDescription] = useState('');
  const [tierLevels, setTierLevels] = useState<TierLevel[]>([
    { id: '1', tierName: '', pointsRequired: '', perks: '' }
  ]);
  const [rewards, setRewards] = useState<Reward[]>([
    { id: '1', reward: '', pointsRequired: '' }
  ]);
  const [earningPoints, setEarningPoints] = useState('');
  const [termsConditions, setTermsConditions] = useState('');

  const addTierLevel = () => {
    setTierLevels([
      ...tierLevels,
      { id: Date.now().toString(), tierName: '', pointsRequired: '', perks: '' }
    ]);
  };

  const updateTierLevel = (id: string, field: keyof TierLevel, value: string) => {
    setTierLevels(tierLevels.map(tier => 
      tier.id === id ? { ...tier, [field]: value } : tier
    ));
  };

  const addReward = () => {
    setRewards([
      ...rewards,
      { id: Date.now().toString(), reward: '', pointsRequired: '' }
    ]);
  };

  const updateReward = (id: string, field: keyof Reward, value: string) => {
    setRewards(rewards.map(reward => 
      reward.id === id ? { ...reward, [field]: value } : reward
    ));
  };

  const handleSave = () => {
    // Handle save logic here
    console.log('Saving program...');
    navigate('/loyalty-programs');
  };

  const handleCancel = () => {
    navigate('/loyalty-programs');
  };

  const handleBack = () => {
    navigate('/loyalty-programs');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={handleBack}
              className="text-gray-600 hover:text-gray-900 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h1 className="text-gray-900">Add New Program</h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              onClick={handleCancel}
              variant="outline"
              className="border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer"
            >
              Save
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-6 max-w-5xl">
        {/* Program Details */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h2 className="text-gray-900 mb-6">Program Details</h2>
          
          <div className="space-y-6">
            {/* Program Name */}
            <div>
              <label className="block text-sm text-gray-700 mb-2">
                Program Name
              </label>
              <Input
                placeholder="Enter full name"
                value={programName}
                onChange={(e) => setProgramName(e.target.value)}
                className="bg-white border-gray-300"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm text-gray-700 mb-2">
                Description
              </label>
              <div className="relative">
                <Textarea
                  placeholder="Placeholder text..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={200}
                  className="bg-white border-gray-300 min-h-[100px] resize-none"
                />
                <div className="absolute bottom-3 right-3 text-xs text-gray-400">
                  {description.length}/200
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tier Level */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h2 className="text-gray-900 mb-6">Tier Level</h2>
          
          <div className="space-y-4">
            {tierLevels.map((tier) => (
              <div key={tier.id} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr_auto] gap-4">
                <div>
                  <label className="block text-sm text-gray-700 mb-2">
                    Tier Name
                  </label>
                  <Input
                    value={tier.tierName}
                    onChange={(e) => updateTierLevel(tier.id, 'tierName', e.target.value)}
                    className="bg-white border-gray-300"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-2">
                    Points Required
                  </label>
                  <Input
                    value={tier.pointsRequired}
                    onChange={(e) => updateTierLevel(tier.id, 'pointsRequired', e.target.value)}
                    className="bg-white border-gray-300"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-2">
                    Perks/Benefits
                  </label>
                  <Input
                    value={tier.perks}
                    onChange={(e) => updateTierLevel(tier.id, 'perks', e.target.value)}
                    className="bg-white border-gray-300"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    onClick={addTierLevel}
                    className="w-10 h-10 border border-gray-300 rounded-md flex items-center justify-center text-gray-600 hover:bg-gray-50 cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rewards Offered */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h2 className="text-gray-900 mb-6">Rewards Offered</h2>
          
          <div className="space-y-4">
            {rewards.map((reward) => (
              <div key={reward.id} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-4">
                <div>
                  <label className="block text-sm text-gray-700 mb-2">
                    Reward
                  </label>
                  <Input
                    value={reward.reward}
                    onChange={(e) => updateReward(reward.id, 'reward', e.target.value)}
                    className="bg-white border-gray-300"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-2">
                    Points Required
                  </label>
                  <Input
                    value={reward.pointsRequired}
                    onChange={(e) => updateReward(reward.id, 'pointsRequired', e.target.value)}
                    className="bg-white border-gray-300"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    onClick={addReward}
                    className="w-10 h-10 border border-gray-300 rounded-md flex items-center justify-center text-gray-600 hover:bg-gray-50 cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Earning Points */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h2 className="text-gray-900 mb-6">Earning Points</h2>
          
          <div>
            <label className="block text-sm text-gray-700 mb-2">
              Description
            </label>
            <div className="relative">
              <Textarea
                placeholder="Placeholder text..."
                value={earningPoints}
                onChange={(e) => setEarningPoints(e.target.value)}
                maxLength={200}
                className="bg-white border-gray-300 min-h-[100px] resize-none"
              />
              <div className="absolute bottom-3 right-3 text-xs text-gray-400">
                {earningPoints.length}/200
              </div>
            </div>
          </div>
        </div>

        {/* Terms & Conditions */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-gray-900 mb-6">Terms & Conditions</h2>
          
          <div>
            <label className="block text-sm text-gray-700 mb-2">
              Description
            </label>
            <div className="relative">
              <Textarea
                placeholder="Placeholder text..."
                value={termsConditions}
                onChange={(e) => setTermsConditions(e.target.value)}
                maxLength={200}
                className="bg-white border-gray-300 min-h-[100px] resize-none"
              />
              <div className="absolute bottom-3 right-3 text-xs text-gray-400">
                {termsConditions.length}/200
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
