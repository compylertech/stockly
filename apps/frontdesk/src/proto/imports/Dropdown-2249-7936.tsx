// @ts-nocheck
function Text() {
  return (
    <div className="basis-0 content-stretch flex gap-[4px] grow items-center min-h-px min-w-px relative shrink-0" data-name="Text">
      <p className="font-['Onest:Regular',sans-serif] font-normal leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Financial Report</p>
    </div>
  );
}

function DropdownItems({ onClick }: { onClick?: () => void }) {
  return (
    <div className="bg-white relative rounded-[8px] shrink-0 w-full cursor-pointer hover:bg-gray-50 transition-colors" data-name="Dropdown Items [1.0]" onClick={onClick}>
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center p-[8px] relative w-full">
          <Text />
        </div>
      </div>
    </div>
  );
}

function Text1() {
  return (
    <div className="basis-0 content-stretch flex gap-[4px] grow items-center min-h-px min-w-px relative shrink-0" data-name="Text">
      <p className="font-['Onest:Regular',sans-serif] font-normal leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Occupancy Report</p>
    </div>
  );
}

function DropdownItems1({ onClick }: { onClick?: () => void }) {
  return (
    <div className="bg-white relative rounded-[8px] shrink-0 w-full cursor-pointer hover:bg-gray-50 transition-colors" data-name="Dropdown Items [1.0]" onClick={onClick}>
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center p-[8px] relative w-full">
          <Text1 />
        </div>
      </div>
    </div>
  );
}

function Text3() {
  return (
    <div className="basis-0 content-stretch flex gap-[4px] grow items-center min-h-px min-w-px relative shrink-0" data-name="Text">
      <p className="font-['Onest:Regular',sans-serif] font-normal leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Housekeeping Reports</p>
    </div>
  );
}

function DropdownItems3({ onClick }: { onClick?: () => void }) {
  return (
    <div className="bg-white relative rounded-[8px] shrink-0 w-full cursor-pointer hover:bg-gray-50 transition-colors" data-name="Dropdown Items [1.0]" onClick={onClick}>
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center p-[8px] relative w-full">
          <Text3 />
        </div>
      </div>
    </div>
  );
}

function Text4() {
  return (
    <div className="basis-0 content-stretch flex gap-[4px] grow items-center min-h-px min-w-px relative shrink-0" data-name="Text">
      <p className="font-['Onest:Regular',sans-serif] font-normal leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Inventory Report</p>
    </div>
  );
}

function DropdownItems4({ onClick }: { onClick?: () => void }) {
  return (
    <div className="bg-white relative rounded-[8px] shrink-0 w-full cursor-pointer hover:bg-gray-50 transition-colors" data-name="Dropdown Items [1.0]" onClick={onClick}>
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center p-[8px] relative w-full">
          <Text4 />
        </div>
      </div>
    </div>
  );
}

function Text5() {
  return (
    <div className="basis-0 content-stretch flex gap-[4px] grow items-center min-h-px min-w-px relative shrink-0" data-name="Text">
      <p className="font-['Onest:Regular',sans-serif] font-normal leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Daily Report</p>
    </div>
  );
}

function DropdownItems5({ onClick }: { onClick?: () => void }) {
  return (
    <div className="bg-white relative rounded-[8px] shrink-0 w-full cursor-pointer hover:bg-gray-50 transition-colors" data-name="Dropdown Items [1.0]" onClick={onClick}>
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center p-[8px] relative w-full">
          <Text5 />
        </div>
      </div>
    </div>
  );
}

export default function Dropdown({ onSelect }: { onSelect?: (report: string) => void }) {
  return (
    <div className="bg-white relative rounded-[16px] shadow-[0px_16px_32px_-12px_rgba(14,18,27,0.1)] size-full" data-name="Dropdown">
      <div className="size-full">
        <div className="content-stretch flex flex-col gap-[4px] items-start overflow-clip p-[8px] relative size-full">
          <DropdownItems onClick={() => onSelect?.('Financial Report')} />
          <DropdownItems1 onClick={() => onSelect?.('Occupancy Report')} />
          <DropdownItems3 onClick={() => onSelect?.('Housekeeping Reports')} />
          <DropdownItems4 onClick={() => onSelect?.('Inventory Report')} />
          <DropdownItems5 onClick={() => onSelect?.('Daily Report')} />
        </div>
      </div>
    </div>
  );
}