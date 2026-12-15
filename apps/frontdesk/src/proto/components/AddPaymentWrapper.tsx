// @ts-nocheck
import svgPaths from "../imports/svg-k8e8oc0r6a";

interface AddPaymentWrapperProps {
  onClose: () => void;
}

function Text() {
  return (
    <div className="content-stretch flex gap-[8px] items-center relative shrink-0 w-full" data-name="Text">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[24px] relative shrink-0 text-[#0e121b] text-[18px] text-nowrap tracking-[-0.27px] whitespace-pre">Add New Payment</p>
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
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Guest</p>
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
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Amount</p>
    </div>
  );
}

function Input() {
  return (
    <div className="basis-0 bg-white grow min-h-px min-w-px relative shrink-0" data-name="Input">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex font-['Inter:Regular',sans-serif] font-normal gap-[8px] items-center leading-[20px] not-italic pl-[12px] pr-[10px] py-[10px] relative text-[#99a0ae] text-[14px] tracking-[-0.084px] w-full">
          <p className="relative shrink-0 text-nowrap whitespace-pre">€</p>
          <p className="basis-0 grow min-h-px min-w-px relative shrink-0">0.00</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border-[#e1e4ea] border-[0px_1px_0px_0px] border-solid inset-0 pointer-events-none" />
    </div>
  );
}

function EuropeanUnion() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="European Union">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g clipPath="url(#clip0_2229_16729)" id="European Union">
          <path d={svgPaths.p1c665200} fill="var(--fill-0, #0052B4)" id="Vector" />
          <g id="Group">
            <path d={svgPaths.p340a6b80} fill="var(--fill-0, #FFDA44)" id="Vector_2" />
            <path d={svgPaths.p304af900} fill="var(--fill-0, #FFDA44)" id="Vector_3" />
            <path d={svgPaths.p1a1f7e00} fill="var(--fill-0, #FFDA44)" id="Vector_4" />
            <path d={svgPaths.p4cb5500} fill="var(--fill-0, #FFDA44)" id="Vector_5" />
            <path d={svgPaths.pe14eef0} fill="var(--fill-0, #FFDA44)" id="Vector_6" />
            <path d={svgPaths.p2e2aea70} fill="var(--fill-0, #FFDA44)" id="Vector_7" />
            <path d={svgPaths.p11697a00} fill="var(--fill-0, #FFDA44)" id="Vector_8" />
            <path d={svgPaths.p31cf0400} fill="var(--fill-0, #FFDA44)" id="Vector_9" />
          </g>
        </g>
        <defs>
          <clipPath id="clip0_2229_16729">
            <rect fill="white" height="20" width="20" />
          </clipPath>
        </defs>
      </svg>
    </div>
  );
}

function ArrowDownSLine1() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="arrow-down-s-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="arrow-down-s-line">
          <path d={svgPaths.p2c6f4a00} fill="var(--fill-0, #525866)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Text1() {
  return (
    <div className="content-stretch flex gap-[2px] items-center relative shrink-0" data-name="Text">
      <p className="font-['Inter:Regular',sans-serif] font-normal leading-[20px] not-italic relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">EUR</p>
      <ArrowDownSLine1 />
    </div>
  );
}

function CompactDropdownsForInput() {
  return (
    <div className="bg-white content-stretch flex gap-[8px] items-center overflow-clip pl-[10px] pr-[8px] py-[10px] relative shrink-0" data-name="Compact Dropdowns for Input [1.0]">
      <EuropeanUnion />
      <Text1 />
    </div>
  );
}

function Amount() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-full" data-name="Amount">
      <div className="content-stretch flex items-start overflow-clip relative rounded-[inherit] w-full">
        <Input />
        <CompactDropdownsForInput />
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function TextInput() {
  return (
    <div className="content-stretch flex flex-col gap-[4px] items-start relative shrink-0 w-full" data-name="Text Input [1.0]">
      <Label1 />
      <Amount />
    </div>
  );
}

function Label2() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-full" data-name="Label [1.0]">
      <p className="font-['Inter:Medium',sans-serif] font-medium leading-[20px] not-italic relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Payment Method</p>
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

function Default1() {
  return (
    <div className="bg-white relative rounded-[8px] shrink-0 w-full" data-name="Default">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[10px] pr-[8px] py-[8px] relative w-full">
          <p className="basis-0 font-['Inter:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px not-italic relative shrink-0 text-[#525866] text-[14px] tracking-[-0.084px]">Placeholder text...</p>
          <ArrowDownSLine2 />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[8px]" />
    </div>
  );
}

function Dropdown1() {
  return (
    <div className="content-stretch flex flex-col gap-[4px] items-start relative shrink-0 w-full" data-name="Dropdown [1.0]">
      <Label2 />
      <Default1 />
    </div>
  );
}

function Label3() {
  return (
    <div className="content-stretch flex gap-px items-center relative shrink-0 w-full" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium leading-[20px] relative shrink-0 text-[#0e121b] text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">Payment Date</p>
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

function TextInput1() {
  return (
    <div className="content-stretch flex flex-col gap-[4px] items-start relative shrink-0 w-full" data-name="Text Input [1.0]">
      <Label3 />
      <Date />
    </div>
  );
}

function Label4() {
  return (
    <div className="content-stretch flex gap-px items-center leading-[20px] relative shrink-0 text-[14px] text-nowrap tracking-[-0.084px] w-full whitespace-pre" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium relative shrink-0 text-[#0e121b]">Attachments</p>
      <p className="font-['Inter:Regular',sans-serif] font-normal not-italic relative shrink-0 text-[#525866]">(Optional)</p>
    </div>
  );
}

function Input1() {
  return (
    <div className="basis-0 bg-white grow min-h-px min-w-px relative shrink-0" data-name="Input">
      <div className="flex flex-row items-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[8px] items-center pl-[12px] pr-[10px] py-[10px] relative w-full">
          <p className="basis-0 font-['Onest:Regular',sans-serif] font-normal grow leading-[20px] min-h-px min-w-px relative shrink-0 text-[#99a0ae] text-[14px] tracking-[-0.084px]">Select file</p>
        </div>
      </div>
      <div aria-hidden="true" className="absolute border-[#e1e4ea] border-[0px_1px_0px_0px] border-solid inset-0 pointer-events-none" />
    </div>
  );
}

function Upload2Line() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="upload-2-line">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="upload-2-line">
          <path d={svgPaths.p9b8a100} fill="var(--fill-0, #525866)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Text2() {
  return (
    <div className="content-stretch flex gap-[2px] items-center relative shrink-0" data-name="Text">
      <Upload2Line />
    </div>
  );
}

function CompactDropdownsForInput1() {
  return (
    <div className="bg-white content-stretch flex gap-[8px] items-center overflow-clip pl-[10px] pr-[8px] py-[10px] relative shrink-0" data-name="Compact Dropdowns for Input [1.0]">
      <Text2 />
    </div>
  );
}

function Amount1() {
  return (
    <div className="bg-white relative rounded-[10px] shrink-0 w-full" data-name="Amount">
      <div className="content-stretch flex items-start overflow-clip relative rounded-[inherit] w-full">
        <Input1 />
        <CompactDropdownsForInput1 />
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function TextInput2() {
  return (
    <div className="content-stretch flex flex-col gap-[4px] items-start relative shrink-0 w-full" data-name="Text Input [1.0]">
      <Label4 />
      <Amount1 />
    </div>
  );
}

function Label5() {
  return (
    <div className="content-stretch flex gap-px items-center leading-[20px] relative shrink-0 text-[14px] text-nowrap tracking-[-0.084px] w-full whitespace-pre" data-name="Label [1.0]">
      <p className="font-['Onest:Medium',sans-serif] font-medium relative shrink-0 text-[#0e121b]">Description</p>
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
      <Label5 />
      <Basic />
    </div>
  );
}

function Frame2() {
  return (
    <div className="content-stretch flex flex-col gap-[24px] items-start justify-center relative shrink-0 w-full">
      <Dropdown />
      <TextInput />
      <Dropdown1 />
      <TextInput1 />
      <TextInput2 />
      <TextArea />
    </div>
  );
}

function Frame() {
  return (
    <div className="content-stretch flex flex-col items-start justify-center relative shrink-0 w-full">
      <Frame2 />
    </div>
  );
}

function Frame1() {
  return (
    <div className="basis-0 grow h-full min-h-px min-w-px relative rounded-[12px] shrink-0">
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

function To() {
  return (
    <div className="basis-0 bg-white grow min-h-px min-w-px relative shrink-0 w-full" data-name="To">
      <div className="overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex items-start p-[20px] relative size-full">
          <Frame1 />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border-[#e1e4ea] border-[0px_0px_1px] border-solid inset-0 pointer-events-none" />
    </div>
  );
}

function Text3() {
  return (
    <div className="content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0" data-name="Text">
      <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-[#525866] text-[14px] text-nowrap tracking-[-0.084px]">
        <p className="leading-[20px] whitespace-pre">Cancel</p>
      </div>
    </div>
  );
}

function Buttons1({ onClick }: { onClick: () => void }) {
  return (
    <div 
      onClick={onClick}
      className="basis-0 bg-white grow min-h-px min-w-px relative rounded-[10px] shrink-0 cursor-pointer hover:bg-gray-50" 
      data-name="Buttons [1.0]"
    >
      <div className="flex flex-row items-center justify-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[4px] items-center justify-center p-[10px] relative w-full">
          <Text3 />
        </div>
      </div>
      <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
    </div>
  );
}

function Text4() {
  return (
    <div className="content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0" data-name="Text">
      <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-[14px] text-nowrap text-white tracking-[-0.084px]">
        <p className="leading-[20px] whitespace-pre">Save Payment</p>
      </div>
    </div>
  );
}

function Buttons2() {
  return (
    <button className="basis-0 bg-[#0e6656] cursor-pointer grow min-h-px min-w-px relative rounded-[10px] shrink-0 hover:bg-[#0a5246]" data-name="Buttons [1.0]">
      <div className="flex flex-row items-center justify-center overflow-clip rounded-[inherit] size-full">
        <div className="content-stretch flex gap-[4px] items-center justify-center p-[10px] relative w-full">
          <Text4 />
        </div>
      </div>
    </button>
  );
}

function Buttons({ onCancel }: { onCancel: () => void }) {
  return (
    <div className="basis-0 content-stretch flex gap-[12px] grow items-center min-h-px min-w-px relative shrink-0" data-name="Buttons">
      <Buttons1 onClick={onCancel} />
      <Buttons2 />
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

export default function AddPaymentWrapper({ onClose }: AddPaymentWrapperProps) {
  return (
    <div className="bg-white content-stretch flex flex-col items-start overflow-clip relative rounded-bl-[16px] rounded-tl-[16px] size-full" data-name="add payment">
      <DrawerHeader onClose={onClose} />
      <To />
      <DrawerFooter onCancel={onClose} />
    </div>
  );
}