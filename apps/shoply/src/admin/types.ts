import type { CheckoutRequest } from "@shoply/lib/storefront-types";

export interface AdminSession {
    token: string;
    email: string;
    name: string;
}

export type AdminOrderStatus = "PLACED" | "PROCESSING" | "FULFILLING" | "COMPLETED" | "CANCELLED" | "REFUNDED";

export interface AdminOrderItem {
    sku: string;
    name: string | null;
    quantity: number;
    totalPrice: number;
    colourway: string | null;
    size: string | null;
}

export interface AdminOrder {
    orderNumber: string;
    orderStatus: AdminOrderStatus;
    placedAt: string | null;
    customerName: string | null;
    customerEmail: string | null;
    customerPhone: string | null;
    /** The CRM client behind the order, when one is linked; the Customers page opens on it. */
    clientId?: string | null;
    currency: string;
    subtotal: number;
    shippingTotal: number;
    grandTotal: number;
    shippingWaived: boolean;
    settlementCurrency: string | null;
    settlementAmount: number | null;
    paymentStatus: string | null;
    paid: boolean;
    paidAt: string | null;
    providerTransactionId: string | null;
    shipToName: string | null;
    shipToPhone: string | null;
    shipToAddress: string | null;
    shipToAddress2: string | null;
    shipToCity: string | null;
    shipToRegion: string | null;
    shipToPostalCode: string | null;
    shipToCountry: string | null;
    /** "PICKUP" when the buyer collects from the shop, else "DELIVERY". Absent on orders placed before this was recorded. */
    deliveryMethod?: "PICKUP" | "DELIVERY" | null;
    /** The shipping zone that set the charge, such as "Within Accra". */
    shippingZone?: string | null;
    notes: string | null;
    items: AdminOrderItem[];
    /*
     * Added by the order-actions backend work. Optional so the portal still works against a
     * server that does not send them yet.
     */
    discountTotal?: number | null;
    source?: string | null;
    fulfillmentStatus?: string | null;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
    shippedAt?: string | null;
    /** The part paid by gift card, in the order's currency. */
    giftCardAmount?: number | null;
    giftCardLast4?: string | null;
    /** Set when the card's part could not be taken: the order must not be shipped. */
    giftCardProblem?: string | null;
}

/** Where a manual order came from; the server reports "storefront" for website orders. */
export type ManualOrderSource = "WHATSAPP" | "IN_STORE" | "PHONE" | "OTHER";

/** Offline ways to be paid. Card methods are rejected by the server. */
export type ManualPaymentMethod = "CASH" | "BANK_TRANSFER" | "MOBILE_MONEY" | "CHECK" | "OTHER";

export interface ShipOrderRequest {
    trackingNumber: string;
    trackingUrl?: string;
}

export interface MarkPaidRequest {
    method: ManualPaymentMethod;
    reference?: string;
    note?: string;
}

export interface CreateOrderRequest {
    /** Exactly the storefront checkout request; the server prices it. */
    order: CheckoutRequest;
    source: ManualOrderSource;
    alreadyPaid: boolean;
    paymentMethod?: ManualPaymentMethod;
    paymentReference?: string;
}

export interface CreateOrderResult {
    order: AdminOrder;
    /** The Paystack link to send the customer. Null when the order was recorded as paid. */
    paymentLink: string | null;
}

export interface AdminOrdersView {
    awaitingFulfilment: AdminOrder[];
    /** Shipped with tracking, not yet delivered. Absent on a server that predates the Shipped stage. */
    shipped?: AdminOrder[];
    shippedCount?: number;
    awaitingPayment: AdminOrder[];
    closed: AdminOrder[];
    awaitingFulfilmentCount: number;
    awaitingPaymentCount: number;
    closedCount: number;
    currency: string | null;
    awaitingFulfilmentValue: number;
    settlementCurrency: string | null;
    collectedValue: number;
}

// ---------- discount links ----------

export type DiscountType = "PERCENTAGE" | "FIXED_AMOUNT";

/** One sellable price point on a product — one row per "piece" for a multi-piece product,
 *  or a single "Standard price" row for a simple product. */
export interface AdminProductPrice {
    label: string;
    price: number;
}

/** What one other currency shows for a piece: a price entered for it (`fixed`) or the main price converted. */
export interface CurrencyPriceRow {
    label: string;
    price: number | null;
    fixed: boolean;
}

export interface ProductCurrencyPrices {
    currency: string;
    /** The conversion rate in force, or null when none is stored. */
    rate: number | null;
    prices: CurrencyPriceRow[];
}

export interface RevenueByCurrency {
    currency: string;
    units: number;
    amount: number;
}

export interface AdminProductSummary {
    id: string;
    code: string;
    name: string;
    slug: string;
    /** The primary image as a URL the browser can load; null when the product has none. */
    imageUrl?: string | null;
    currency: string;
    /** The cheapest price point — what a fixed-amount discount's 50% floor is checked against. */
    minPrice: number | null;
    prices: AdminProductPrice[];
    /*
     * Added by the products admin API. Optional so the page still works against a server that does
     * not send them: a product with no `visible` is treated as live, and no `sold` shows a dash.
     */
    status?: ProductStatus;
    /** Each other currency's price per piece; empty when the product sells in `currency` only. */
    currencyPrices?: ProductCurrencyPrices[];
    /** Money is never added across currencies: one figure per currency. */
    revenueByCurrency?: RevenueByCurrency[];
    active?: boolean;
    /** On the storefront right now: active and ACTIVE. The "Live / Hidden" badge reads this. */
    visible?: boolean;
    sold?: number;
    revenue?: number;
    /** The collections and product types it is in. Absent from a server that does not send them. */
    collections?: CollectionRef[];
    /** When it was added. Absent from a server that does not send it. */
    createdAt?: string;
}

export type CollectionKind = "COLLECTION" | "TYPE";

/** A collection a product is in. */
export interface CollectionRef {
    id: string;
    name: string;
    slug: string;
    kind: CollectionKind;
    active: boolean;
}

/** A collection (Refined Basics II) or product type (Dresses): how the storefront groups products. */
export interface AdminCollection {
    id: string;
    code: string;
    name: string;
    /** The storefront address: /collections/{slug}. */
    slug: string;
    description: string | null;
    kind: CollectionKind;
    /** False keeps it out of the menu and out of search results; the page still opens for anyone with the link. */
    showInMenu: boolean;
    /** Whether the home page's collections row pictures it. Only collections are shown there. */
    showOnHome: boolean;
    /** Off takes it off the storefront altogether. */
    active: boolean;
    sortOrder: number;
    imageUrl: string | null;
    /** On sale now. */
    liveCount: number;
    /** Every product in it, on sale or not. */
    totalCount: number;
}

export interface CollectionProduct {
    id: string;
    code: string;
    name: string;
    slug: string;
    imageUrl: string | null;
    visible: boolean;
}

/** On a change, a field left out stays as it is. */
export interface SaveCollectionRequest {
    name: string;
    slug?: string;
    description?: string;
    kind?: CollectionKind;
    showInMenu?: boolean;
    showOnHome?: boolean;
    active?: boolean;
}

export type ProductStatus = "ACTIVE" | "DRAFT" | "ARCHIVED";

// ---------- product content (the catalog endpoints) ----------

export interface LabelValue {
    label: string;
    value: string;
}

export interface ProductColourway {
    hero?: string;
    detail?: string;
    swatch?: string;
    [key: string]: unknown;
}

/**
 * Storefront content that lives on the product's `attributes`. The server replaces `attributes`
 * as a whole, so anything this portal does not edit (the index signature) must be sent back as it
 * came, or it is lost.
 */
export interface ProductAttributes {
    collection?: string;
    tagline?: string;
    preOrder?: boolean;
    madeToMeasureNote?: string;
    colourways?: Record<string, ProductColourway>;
    /** Free text about the piece: paragraphs, "- " bullets, "## " headings. */
    detailsText?: string;
    /** Label and value rows (fabric, fit, care). */
    details?: LabelValue[];
    shipment?: LabelValue[];
    shipping?: { rates?: Record<string, number>; default?: number; [key: string]: unknown };
    [key: string]: unknown;
}

export interface ProductDetail {
    id: string;
    code: string;
    name: string;
    slug: string;
    brand: string | null;
    description: string | null;
    shortDescription: string | null;
    status: ProductStatus;
    currency: string;
    basePrice: number | null;
    primaryImageId: string | null;
    imageIds: string[] | null;
    tags: string[] | null;
    attributes: ProductAttributes | null;
}

export interface ProductVariant {
    id: string;
    sku: string;
    name: string | null;
    optionValues: Record<string, string> | null;
    priceOverride: number | null;
    currency: string;
    active: boolean;
}

/** A partial variant update. Never `priceOverride` or `currency`: prices go through the prices endpoint. */
export interface UpdateVariantRequest {
    name?: string;
    /** Replaced as a whole: send every option, not just the one that changed. */
    optionValues?: Record<string, string>;
    active?: boolean;
}

/** A partial update: what is omitted is left alone. Never `status`, `active`, `slug` or prices. */
export interface UpdateProductContent {
    /** The main picture: an upload's short id or a storefront path, 50 characters at most. Left out, it is unchanged. */
    primaryImageId?: string;
    brand?: string;
    shortDescription?: string;
    description?: string;
    attributes?: ProductAttributes;
}

export interface UploadedImage {
    secureUrl: string;
    url?: string;
    /** The short id the upload is stored under, like uploads/abc123. */
    publicId?: string;
}

export interface ProductPriceChange {
    /** One of the product's `prices[].label`. */
    label: string;
    /** Null with a `currency` removes that currency's fixed price. A main price is never null. */
    price: number | null;
    /** Leave out (or the product's own currency) for the main price; otherwise a fixed price in that currency. */
    currency?: string;
}

export interface ExchangeRate {
    id: string;
    from: string;
    to: string;
    /** 1 `from` buys this many `to`. */
    rate: number;
    active: boolean;
    effectiveFrom: string;
    effectiveTo: string | null;
    note: string | null;
}

export interface SetExchangeRateRequest {
    from: string;
    to: string;
    rate: number;
    note?: string;
}

export interface CreateProductVariant {
    sku: string;
    name?: string;
    optionValues?: Record<string, string>;
    price?: number;
    primaryImageId?: string;
}

export interface CreateProductRequest {
    code: string;
    name: string;
    slug?: string;
    brand?: string;
    shortDescription?: string;
    description?: string;
    /** A path the storefront serves, 50 characters at most. The API does not upload files. */
    primaryImageId?: string;
    currency: string;
    price?: number;
    /** Saved as a draft unless true. */
    visible?: boolean;
    variants?: CreateProductVariant[];
}

export interface AdminDiscountLink {
    id: string;
    productId: string;
    productName: string;
    productSlug: string | null;
    code: string;
    discountType: DiscountType;
    discountValue: number;
    currency: string | null;
    active: boolean;
    note: string | null;
    createdAt: string;
}

export interface CreateDiscountLinkRequest {
    productId: string;
    discountType: DiscountType;
    discountValue: number;
    code?: string;
    note?: string;
}

// ---------- customers ----------

export interface CustomerMoney {
    currency: string;
    amount: number;
}

/** A CRM client who has placed storefront orders. Amounts are never added across currencies. */
export interface AdminCustomer {
    clientId: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    status: string;
    billingAccounts: { id: string; accountNumber: string }[];
    /** Orders that are not cancelled, including ones still waiting on payment. */
    orderCount: number;
    /** Orders that are paid and still stand. */
    paidOrderCount: number;
    totalSpent: CustomerMoney[];
    firstOrderAt: string | null;
    lastOrderAt: string | null;
}

export interface CustomerOrderRow {
    orderNumber: string;
    status: string;
    currency: string;
    grandTotal: number;
    placedAt: string | null;
}

export interface AdminCustomerDetail {
    customer: AdminCustomer;
    orders: CustomerOrderRow[];
}

// ---------- inventory ----------

/** UNTRACKED variants have no quantity and sell without limit until one is entered. */
export type StockStatus = "UNTRACKED" | "IN_STOCK" | "LOW" | "OUT";
export type StockReason = "RESTOCK" | "MANUAL_ADJUSTMENT" | "RETURN";

export interface AdminStockRow {
    sku: string;
    productName: string | null;
    variantName: string | null;
    colour: string | null;
    size: string | null;
    image: string | null;
    /** Null while untracked. */
    onHand: number | null;
    lowStockThreshold: number | null;
    status: StockStatus;
    /** False when the stock figure no longer equals the sum of its movements. */
    ledgerInSync: boolean;
    variantActive: boolean;
}

export interface AdminStockSummary {
    variants: number;
    tracked: number;
    untracked: number;
    inStock: number;
    low: number;
    out: number;
    outOfSync: number;
}

export interface AdminStockView {
    items: AdminStockRow[];
    page: number;
    size: number;
    total: number;
    summary: AdminStockSummary;
}

export interface AdminStockMovement {
    id: string;
    occurredAt: string;
    /** Signed: positive added units, negative removed them. */
    change: number;
    reason: string;
    note: string | null;
    orderNumber: string | null;
    by: string | null;
}

export interface AdjustStockRequest {
    change: number;
    reason: StockReason;
    note?: string;
}

// ---------- payments: the shop's own Paystack keys ----------

export type PaystackMode = "TEST" | "LIVE";

/** One stored set of keys. The secret key is write-only: only a short hint like `sk_live_...a1b2` ever comes back. */
export interface PaystackCredential {
    mode: PaystackMode;
    publicKey: string;
    secretKeyHint: string;
    active: boolean;
    updatedAt: string | null;
}

/** The shop's name as customers see it, and its logo. `shopName` is blank when the organisation's full name is used. */
export interface ShopIdentity {
    organisationName: string;
    shopName: string | null;
    shownName: string;
    logoUrl: string | null;
}

export interface PaystackSettings {
    /** Whose Paystack account takes the money: the shop's own (TENANT) or the platform's (PLATFORM). */
    keysInUse: "TENANT" | "PLATFORM";
    /** The mode of the active keys; null while the platform's account is in use. */
    activeMode: PaystackMode | null;
    credentials: PaystackCredential[];
}

export interface PaystackConnectionTest {
    mode: PaystackMode;
    ok: boolean;
    message: string;
}

export interface SavePaystackKeysRequest {
    publicKey: string;
    secretKey: string;
    /** Use these keys from now on. Left out, they become active only if no keys are active yet. */
    activate?: boolean;
}

// ---------- editable customer emails ----------

export type EmailKind = "TRANSACTIONAL" | "PROMOTIONAL";
export type EmailBlockType = "HEADING" | "TEXT" | "IMAGE" | "BUTTON" | "PRODUCT" | "ORDER_ITEMS" | "DIVIDER";

/** One building block of an email. Only the fields its type uses are set. */
export interface EmailBlock {
    type: EmailBlockType;
    text?: string | null;
    url?: string | null;
    alt?: string | null;
    label?: string | null;
    productId?: string | null;
    /** The exact image chosen from the product, as the server stores it. */
    imageId?: string | null;
    showPrice?: boolean | null;
    /** Buttons only: "center" puts it in the middle. */
    align?: string | null;
}

export interface EmailTemplate {
    key: string;
    name: string;
    kind: EmailKind;
    /** System emails (order confirmation, shipped) can be edited and switched off but not deleted. */
    system: boolean;
    subject: string;
    blocks: EmailBlock[];
    enabled: boolean;
    lastEditedBy: string | null;
    updatedAt: string | null;
}

export interface SaveEmailTemplateRequest {
    name?: string;
    subject: string;
    blocks: EmailBlock[];
    enabled?: boolean;
}

export interface EmailTemplatePreview {
    subject: string | null;
    html: string | null;
    text: string | null;
    /** Why the email cannot be saved or sent yet; when set there is no html. */
    problems: string[];
    /** Worth knowing, but they do not stop it. */
    warnings: string[];
}

export interface EmailVariableInfo {
    token: string;
    /** What to type, e.g. {{firstName}}. */
    insert: string;
    description: string;
    sample: string;
    availableIn: EmailKind[];
}

export interface ProductImageOption {
    id: string;
    url: string;
    primary: boolean;
}

export interface EmailUsage {
    key: string;
    name: string;
    enabled: boolean;
}

export type AudienceType = "ALL_CUSTOMERS" | "OPTED_IN" | "SELECTED";

export interface EmailAudience {
    type: "ALL_CUSTOMERS" | "OPTED_IN";
    label: string;
    total: number;
    suppressed: number;
    sendable: number;
}

export interface BroadcastRequest {
    audience: AudienceType;
    emails?: string[];
    /** Must equal the number who would receive it. */
    confirmCount: number;
}

export interface Broadcast {
    batchId: string;
    templateKey: string;
    state: "SENDING" | "DONE";
    total: number;
    queued: number;
    sent: number;
    failed: number;
    skipped: number;
}

export interface EmailLogRow {
    id: string;
    templateKey: string;
    recipientEmail: string;
    subject: string | null;
    status: "QUEUED" | "SENT" | "FAILED" | "SKIPPED" | "TEST";
    error: string | null;
    batchId: string | null;
    sentBy: string | null;
    createdAt: string;
    sentAt: string | null;
}

/** Someone on the mailing list; `subscribed` is false when they have unsubscribed since. */
export interface Subscriber { email: string; source: string; subscribedAt: string; subscribed: boolean; firstName?: string | null; lastName?: string | null; phone?: string | null; campaign?: string | null }

export type GiftCardStatus = "AWAITING_PAYMENT" | "SCHEDULED" | "ACTIVE" | "USED_UP" | "EXPIRED" | "DISABLED";

export interface AdminGiftCard {
    id: string;
    codeLast4: string;
    status: GiftCardStatus;
    currency: string;
    initialAmount: number;
    balance: number;
    purchaserName: string | null;
    purchaserEmail: string | null;
    recipientName: string | null;
    recipientEmail: string;
    deliverOn: string | null;
    deliveredAt: string | null;
    expiresAt: string | null;
    /** Who issued it by hand; null for a card that was bought. */
    issuedBy: string | null;
    sendAttempts: number;
    createdAt: string;
}

export interface GiftCardPage { content: AdminGiftCard[]; totalElements: number; totalPages: number; number: number; size: number }

export interface GiftCardTotals { currency: string; sold: number; issuedByHand: number; adjusted: number; spent: number; expired: number; outstanding: number }

export interface GiftCardEvent {
    type: "ISSUE" | "HOLD" | "RELEASE" | "CAPTURE" | "REFUND" | "ADJUST" | "EXPIRE" | "DISABLE" | "ENABLE" | "EXTEND" | "RESEND";
    amount: number;
    movesBalance: boolean;
    orderNumber: string | null;
    orderAmount: number | null;
    orderCurrency: string | null;
    actor: string | null;
    note: string | null;
    validUntil: string | null;
    at: string;
}

export interface GiftCardDetail {
    card: AdminGiftCard;
    message: string | null;
    imageUrl: string | null;
    available: number;
    paymentId: string | null;
    history: GiftCardEvent[];
}

export interface IssueGiftCardRequest {
    requestId: string;
    amount: number;
    currency: string;
    recipientEmail: string;
    recipientName?: string;
    senderName?: string;
    message?: string;
    deliverOn?: string;
    reason: string;
}

export type GiftCardAction = "resend" | "disable" | "enable" | "adjust" | "extend";

// ---------- collection launches ----------

export type LaunchMode = "EARLY_ACCESS" | "EVERYONE";
export type LaunchPhase = "SCHEDULED" | "EARLY_ACCESS" | "LIVE" | "CANCELLED";
export type LaunchEmailState = "NONE" | "PENDING" | "SENDING" | "SENT" | "EMPTY" | "FAILED";

/** A new collection going live: when, who sees it first, and the email that tells the campaign's subscribers. */
export interface CollectionLaunch {
    id: string;
    name: string;
    /** The campaign's short name, from its sign-up link (/join?c=slug). */
    slug: string;
    collectionId: string;
    collectionName: string | null;
    collectionSlug: string | null;
    mode: LaunchMode;
    phase: LaunchPhase;
    earlyAccessAt: string | null;
    publicAt: string;
    launchedAt: string | null;
    launchNote: string | null;
    /** Products in the collection that are not on sale yet, and how many it has. */
    hiddenProducts: number;
    totalProducts: number;
    /** People who signed up through the campaign and confirmed, and how many of them can be emailed. */
    signups: number;
    subscribers: number;
    signupLink: string;
    /** The link the email carries: private for early access, the collection page otherwise. */
    accessLink: string;
    sendEmail: boolean;
    emailSubject: string | null;
    emailHeading: string | null;
    emailBody: string | null;
    emailButton: string | null;
    /** A product from the collection shown in the email. */
    featuredProductId: string | null;
    emailTemplateKey: string | null;
    emailState: LaunchEmailState;
    emailError: string | null;
    emailSentAt: string | null;
    emailProgress: { state: string; total: number; sent: number; failed: number; skipped: number } | null;
}

export interface SaveLaunchRequest {
    name: string;
    slug?: string;
    collectionId: string;
    mode: LaunchMode;
    earlyAccessAt: string | null;
    publicAt: string;
    sendEmail: boolean;
    emailSubject: string;
    emailHeading: string;
    emailBody: string;
    emailButton: string;
    featuredProductId: string | null;
}

// ---------- new order alerts ----------

export interface OrderAlertSettings {
    enabled: boolean;
    /** The address the shop chose, or null. */
    email: string | null;
    /** Where alerts go now: the chosen address, else the shop's contact email. Null when there is neither. */
    sendsTo: string | null;
    contactEmail: string | null;
}

export interface OrderAlertSent { orderNumber: string; sentTo: string; paymentStatus: string }

export interface OrderEmailPreview { to: string; subject: string; html: string; warnings: string[] }
export interface OrderEmailSent { orderNumber: string; sentTo: string; subject: string }
