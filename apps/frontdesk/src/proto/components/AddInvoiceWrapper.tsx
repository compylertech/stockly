// @ts-nocheck
import svgPaths from "../imports/svg-2oeyr8zq1f";

interface AddInvoiceWrapperProps {
  onClose: () => void;
}

function Text() {
  return (
    <div className="content-stretch flex gap-[8px] items-center relative shrink-0 w-full" data-name="Text">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[24px] relative shrink-0 text-[#0e121b] text-[18px] text-nowrap tracking-[-0.27px] whitespace-pre">Add New Invoice</p>
    </div>
  );
}

function Title() {
  return (
    <div className="basis-0 content-stretch flex flex-col grow items-start justify-center min-h-px min-w-px relative shrink-0" data-name="Title">
      <Text />
    </div>
  );
}

function CloseLine() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="close-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="close-line">
          <path d={svgPaths.p1167ea80} fill="var(--fill-0, #525866)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function CompactButton({ onClick }: { onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className="content-stretch cursor-pointer flex items-center justify-center overflow-clip p-[2px] relative rounded-[6px] shrink-0 hover:bg-gray-100" 
      data-name="Compact Button [1.0]"
    >
      <CloseLine />
    </button>
  );
}

function DrawerHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="bg-white relative shrink-0 w-full" data-name="Drawer Header [1.0]">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[12px] items-center p-[20px] relative w-full">
          <Title />
          <CompactButton onClick={onClose} />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border-[#e1e4ea] border-[0px_0px_1px] border-solid inset-0 pointer-events-none" />
    </div>
  );
}

function Title1() {
  return (
    <div className="content-stretch flex gap-[6px] items-center relative shrink-0 w-full" data-name="Title">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[24px] relative shrink-0 text-[#0e121b] text-[16px] text-nowrap tracking-[-0.176px] whitespace-pre">Details</p>
    </div>
  );
}

function Label() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-full" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Name</p>
    </div>
  );
}

function ArrowDownSLine() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="arrow-down-s-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="arrow-down-s-line">
          <path d={svgPaths.p2c6f4a00} fill="var(--fill-0, #99A0AE)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Default() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-full" data-name="Default">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Onest:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px relative shrink-0 text-[#525866] text-[14px] tracking-[-0.084px]">Select</p>
          <ArrowDownSLine />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Dropdown() {
  return (
    <div className="content-stretch flex flex-col gap-[4px] items-start relative shrink-0 w-full" data-name="Dropdown [1.0]">
      <Label />
      <Default />
    </div>
  );
}

function Label1() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-full" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Issue Date</p>
    </div>
  );
}

function Date() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-full" data-name="Date">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Inter:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px not-italic relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px]">DD / MM / YYYY</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function TextInput() {
  return (
    <div className="content-stretch flex flex-col gap-[4px] items-start relative shrink-0 w-full" data-name="Text Input [1.0]">
      <Label1 />
      <Date />
    </div>
  );
}

function Label2() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-full" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Due Date</p>
    </div>
  );
}

function Date1() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-full" data-name="Date">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Inter:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px not-italic relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px]">DD / MM / YYYY</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function TextInput1() {
  return (
    <div className="content-stretch flex flex-col gap-[4px] items-start relative shrink-0 w-full" data-name="Text Input [1.0]">
      <Label2 />
      <Date1 />
    </div>
  );
}

function Label3() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-full" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Currency</p>
    </div>
  );
}

function ArrowDownSLine1() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="arrow-down-s-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="arrow-down-s-line">
          <path d={svgPaths.p2c6f4a00} fill="var(--fill-0, #99A0AE)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Default1() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-full" data-name="Default">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Onest:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px relative shrink-0 text-[#525866] text-[14px] tracking-[-0.084px]">Select</p>
          <ArrowDownSLine1 />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Dropdown1() {
  return (
    <div className="content-stretch flex flex-col gap-[4px] items-start relative shrink-0 w-full" data-name="Dropdown [1.0]">
      <Label3 />
      <Default1 />
    </div>
  );
}

function Frame3() {
  return (
    <div className="content-stretch flex flex-col gap-[24px] items-start relative shrink-0 w-full">
      <Dropdown />
      <TextInput />
      <TextInput1 />
      <Dropdown1 />
    </div>
  );
}

function Frame() {
  return (
    <div className="content-stretch flex flex-col items-start justify-center relative shrink-0 w-full">
      <Frame3 />
    </div>
  );
}

function Frame1() {
  return (
    <div className="relative shrink-0 w-full" data-name="frame">
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[12px]" />
      <div className="size-full">
        <div className="content-stretch flex flex-col gap-[16px] items-start p-[16px] relative size-full">
          <Title1 />
          <Frame />
        </div>
      </div>
    </div>
  );
}

function Title2() {
  return (
    <div className="content-stretch flex gap-[6px] items-center relative shrink-0 w-full" data-name="Title">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[24px] relative shrink-0 text-[#0e121b] text-[16px] text-nowrap tracking-[-0.176px] whitespace-pre">Details</p>
    </div>
  );
}

function Label4() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-[400px]" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Description</p>
    </div>
  );
}

function Label5() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-[120px]" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Quantity</p>
    </div>
  );
}

function Label6() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-[120px]" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Unit Price</p>
    </div>
  );
}

function Label7() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-[120px]" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Total</p>
    </div>
  );
}

function Frame11() {
  return (
    <div className="content-stretch flex gap-[8px] items-center relative shrink-0 w-full">
      <Label4 />
      <Label5 />
      <Label6 />
      <Label7 />
    </div>
  );
}

function ArrowDownSLine2() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="arrow-down-s-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="arrow-down-s-line">
          <path d={svgPaths.p2c6f4a00} fill="var(--fill-0, #99A0AE)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Default2() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-[400px]" data-name="Default">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Onest:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px relative shrink-0 text-[#525866] text-[14px] tracking-[-0.084px]">Select</p>
          <ArrowDownSLine2 />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Date2() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-[120px]" data-name="Date">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Inter:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px not-italic relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px]">&nbsp;</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Date3() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-[120px]" data-name="Date">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Inter:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px not-italic relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px]">&nbsp;</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Date4() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-[120px]" data-name="Date">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Inter:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px not-italic relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px]">&nbsp;</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Frame13() {
  return (
    <div className="content-stretch flex gap-[8px] items-center relative shrink-0">
      <Date2 />
      <Date3 />
      <Date4 />
    </div>
  );
}

function DeleteBinLine() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="delete-bin-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 24 24">
        <g id="delete-bin-line">
          <path d={svgPaths.p31011200} fill="var(--fill-0, #FB3748)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Frame4() {
  return (
    <div className="content-stretch flex gap-[8px] items-end relative shrink-0 w-full">
      <Default2 />
      <Frame13 />
      <DeleteBinLine />
    </div>
  );
}

function ArrowDownSLine3() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="arrow-down-s-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="arrow-down-s-line">
          <path d={svgPaths.p2c6f4a00} fill="var(--fill-0, #99A0AE)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Default3() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-[400px]" data-name="Default">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Onest:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px relative shrink-0 text-[#525866] text-[14px] tracking-[-0.084px]">Select</p>
          <ArrowDownSLine3 />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Date5() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-[120px]" data-name="Date">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Inter:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px not-italic relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px]">&nbsp;</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Date6() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-[120px]" data-name="Date">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Inter:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px not-italic relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px]">&nbsp;</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Date7() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-[120px]" data-name="Date">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Inter:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px not-italic relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px]">&nbsp;</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Frame14() {
  return (
    <div className="content-stretch flex gap-[8px] items-center relative shrink-0">
      <Date5 />
      <Date6 />
      <Date7 />
    </div>
  );
}

function DeleteBinLine1() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="delete-bin-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 24 24">
        <g id="delete-bin-line">
          <path d={svgPaths.p31011200} fill="var(--fill-0, #FB3748)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Frame5() {
  return (
    <div className="content-stretch flex gap-[8px] items-end relative shrink-0 w-full">
      <Default3 />
      <Frame14 />
      <DeleteBinLine1 />
    </div>
  );
}

function AddCircleLine() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="add-circle-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="add-circle-line">
          <path d={svgPaths.p2fe6ef80} fill="var(--fill-0, #525866)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Text1() {
  return (
    <div className="content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0" data-name="Text">
      <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-[#525866] text-[14px] text-nowrap tracking-[-0.084px]">
        <p className="leading-[20px] whitespace-pre">Add item</p>
      </div>
    </div>
  );
}

function Buttons1() {
  return (
    <button className="content-stretch cursor-pointer flex gap-[4px] items-center justify-center p-[10px] relative rounded-[10px] shrink-0 hover:bg-gray-100" data-name="Buttons [1.0]">
      <AddCircleLine />
      <Text1 />
    </button>
  );
}

function Frame12() {
  return (
    <div className="content-stretch flex flex-col gap-[16px] items-start relative shrink-0 w-full">
      <Frame11 />
      <Frame4 />
      <Frame5 />
      <Buttons1 />
    </div>
  );
}

function Frame6() {
  return (
    <div className="content-stretch flex items-center justify-end relative shrink-0 w-full">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap text-right tracking-[-0.084px] whitespace-pre">Subtotal:</p>
    </div>
  );
}

function Frame7() {
  return (
    <div className="content-stretch flex items-center justify-end relative shrink-0 w-full">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap text-right tracking-[-0.084px] whitespace-pre">$0.00</p>
    </div>
  );
}

function Frame8() {
  return (
    <div className="content-stretch flex gap-[8px] items-center relative shrink-0 w-full">
      <Frame6 />
      <Frame7 />
    </div>
  );
}

function Frame9() {
  return (
    <div className="content-stretch flex items-center justify-end relative shrink-0 w-full">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap text-right tracking-[-0.084px] whitespace-pre">Tax (10%):</p>
    </div>
  );
}

function Frame10() {
  return (
    <div className="content-stretch flex items-center justify-end relative shrink-0 w-full">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap text-right tracking-[-0.084px] whitespace-pre">$0.00</p>
    </div>
  );
}

function Frame15() {
  return (
    <div className="content-stretch flex gap-[8px] items-center relative shrink-0 w-full">
      <Frame9 />
      <Frame10 />
    </div>
  );
}

function Frame16() {
  return (
    <div className="content-stretch flex items-center justify-end relative shrink-0 w-full">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap text-right tracking-[-0.084px] whitespace-pre">Total:</p>
    </div>
  );
}

function Frame17() {
  return (
    <div className="content-stretch flex items-center justify-end relative shrink-0 w-full">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap text-right tracking-[-0.084px] whitespace-pre">$0.00</p>
    </div>
  );
}

function Frame18() {
  return (
    <div className="content-stretch flex gap-[8px] items-center relative shrink-0 w-full">
      <Frame16 />
      <Frame17 />
    </div>
  );
}

function Frame19() {
  return (
    <div className="content-stretch flex flex-col gap-[8px] items-start relative shrink-0 w-full">
      <Frame8 />
      <Frame15 />
      <Frame18 />
    </div>
  );
}

function Label8() {
  return (
    <div className="content-stretch flex gap-px items-center leading-[20px] relative shrink-0 text-[14px] text-nowrap tracking-[-0.084px] w-full whitespace-pre" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium relative shrink-0 text-[#0e121b]">Notes</p>
      <p className="font-['Inter:Regular',sans-serif] font-normal not-italic relative shrink-0 text-[#525866]">(Optional)</p>
    </div>
  );
}

function Resize() {
  return (
    <div className="relative shrink-0 size-[12px]" data-name="Resize">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 12 12">
        <g id="Resize">
          <path d={svgPaths.p20c3d500} id="Vector" stroke="var(--stroke-0, #99A0AE)" />
        </g>
      </svg>
    </div>
  );
}

function CharacterCounter() {
  return (
    <div className="content-stretch flex gap-[6px] items-center justify-end relative shrink-0 w-full" data-name="Character Counter [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[12px] relative shrink-0 text-[#99a0ae] text-[11px] text-nowrap text-right tracking-[0.22px] uppercase whitespace-pre">0/200</p>
      <Resize />
    </div>
  );
}

function Basic() {
  return (
    <div className="basis-0 bg-white grow min-h-px min-w-px relative rounded-[12px] shrink-0 w-full" data-name="Basic">
      <div className="flex flex-col justify-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex flex-col gap-[8px] items-start justify-center pl-[12px] pr-[10px] py-[10px] relative size-full">
          <p className="basis-0 font-['Onest:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px] w-full">Placeholder text...</p>
          <CharacterCounter />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[12px]" />
    </div>
  );
}

function TextArea() {
  return (
    <div className="content-stretch flex flex-col gap-[4px] h-[95px] items-start relative shrink-0 w-full" data-name="Text Area [1.0]">
      <Label8 />
      <Basic />
    </div>
  );
}

function Frame20() {
  return (
    <div className="content-stretch flex flex-col gap-[16px] items-start relative shrink-0 w-full">
      <Frame12 />
      <Frame19 />
      <TextArea />
    </div>
  );
}

function Frame2() {
  return (
    <div className="relative shrink-0 w-full" data-name="frame">
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[12px]" />
      <div className="size-full">
        <div className="content-stretch flex flex-col gap-[16px] items-start p-[16px] relative size-full">
          <Title2 />
          <Frame20 />
        </div>
      </div>
    </div>
  );
}

function To() {
  return (
    <div className="basis-0 bg-white grow min-h-px min-w-px overflow-y-auto relative shrink-0 w-full" data-name="To">
      <div className="overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex flex-col gap-[16px] items-start p-[20px] relative size-full">
          <Frame1 />
          <Frame2 />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border-[#e1e4ea] border-[0px_0px_1px] border-solid inset-0 pointer-events-none" />
    </div>
  );
}

function Text2() {
  return (
    <div className="content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0" data-name="Text">
      <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-[#525866] text-[14px] text-nowrap tracking-[-0.084px]">
        <p className="leading-[20px] whitespace-pre">Cancel</p>
      </div>
    </div>
  );
}

function Buttons2({ onClick }: { onClick: () => void }) {
  return (
    <div 
      onClick={onClick}
      className="basis-0 bg-white cursor-pointer grow min-h-px min-w-px relative rounded-[10px] shrink-0 hover:bg-gray-50" 
      data-name="Buttons [1.0]"
    >
      <div className="flex flex-row items-center justify-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[4px] items-center justify-center p-[10px] relative w-full">
          <Text2 />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Text3() {
  return (
    <div className="content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0" data-name="Text">
      <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-[14px] text-nowrap text-white tracking-[-0.084px]">
        <p className="leading-[20px] whitespace-pre">Create Invoice</p>
      </div>
    </div>
  );
}

function Buttons3() {
  return (
    <button className="basis-0 bg-[#0e6656] cursor-pointer grow min-h-px min-w-px relative rounded-[10px] shrink-0 hover:bg-[#0a5246]" data-name="Buttons [1.0]">
      <div className="flex flex-row items-center justify-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[4px] items-center justify-center p-[10px] relative w-full">
          <Text3 />
        </div>
      </div>
    </button>
  );
}

function Buttons({ onCancel }: { onCancel: () => void }) {
  return (
    <div className="basis-0 content-stretch flex gap-[12px] grow items-center min-h-px min-w-px relative shrink-0" data-name="Buttons">
      <Buttons2 onClick={onCancel} />
      <Buttons3 />
    </div>
  );
}

function DrawerFooter({ onCancel }: { onCancel: () => void }) {
  return (
    <div className="bg-white relative shrink-0 w-full" data-name="Drawer Footer [1.0]">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex items-center p-[20px] relative w-full">
          <Buttons onCancel={onCancel} />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border-[#e1e4ea] border-[1px_0px_0px] border-solid inset-0 pointer-events-none" />
    </div>
  );
}

export default function AddInvoiceWrapper({ onClose }: AddInvoiceWrapperProps) {
  return (
    <div className="bg-white content-stretch flex flex-col items-start overflow-clip relative rounded-bl-[16px] rounded-tl-[16px] size-full" data-name="add invoice">
      <DrawerHeader onClose={onClose} />
      <To />
      <DrawerFooter onCancel={onClose} />
    </div>
  );
}