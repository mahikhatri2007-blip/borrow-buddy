import crypto from 'node:crypto';
import type {
  AdminAuditRecord,
  AppNotification,
  BorrowTransaction,
  CampusItem,
  DisputeRecord,
  ItemCategory,
  MessageItem,
  PlatformStats,
  StudentPrivateProfile,
  StudentPublicProfile,
  TrustStandingLabel,
  TrustStats,
  VerificationStatus,
} from '../src/types/borrowbuddy.ts';

export interface StoredUser {
  id: string;
  fullName: string;
  collegeEmail: string;
  studentId: string;
  department: string;
  graduationYear: string;
  avatarUrl?: string;
  passwordHash?: string; // scrypt salt:hash for registered users; demo accounts use demo-login
  emailVerified: boolean;
  verificationCode?: string;
  resetCode?: string;
  verificationStatus: VerificationStatus;
  isDemo: boolean;
  createdAt: string;
}

export interface SessionRecord {
  token: string;
  role: 'student' | 'admin';
  userId?: string;
  adminLabel?: string;
  expiresAt: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function daysFromToday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function isoDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString();
}

class BorrowBuddyStore {
  users: StoredUser[] = [];
  items: CampusItem[] = [];
  transactions: BorrowTransaction[] = [];
  disputes: DisputeRecord[] = [];
  messages: MessageItem[] = [];
  notifications: AppNotification[] = [];
  adminAuditLogs: AdminAuditRecord[] = [];
  sessions = new Map<string, SessionRecord>();
  maxActiveBorrowLimit = 3;
  claimedAdminHash: string | null = null;

  constructor() {
    this.seedDemoData();
  }

  private seedDemoData(): void {
    const demoUsers: StoredUser[] = [
      {
        id: 'stu_rahul',
        fullName: 'Rahul Sharma',
        collegeEmail: 'rahul.sharma@iitb.ac.in',
        studentId: '23B0419',
        department: 'Mechanical Engineering',
        graduationYear: '2027',
        emailVerified: true,
        verificationStatus: 'Verified',
        isDemo: true,
        createdAt: isoDaysAgo(180),
      },
      {
        id: 'stu_ananya',
        fullName: 'Ananya Verma',
        collegeEmail: 'ananya.verma@iitb.ac.in',
        studentId: '22B0182',
        department: 'Computer Science',
        graduationYear: '2026',
        emailVerified: true,
        verificationStatus: 'Verified',
        isDemo: true,
        createdAt: isoDaysAgo(210),
      },
      {
        id: 'stu_kabir',
        fullName: 'Kabir Mehta',
        collegeEmail: 'kabir.mehta@iitb.ac.in',
        studentId: '25B0914',
        department: 'Electrical Engineering',
        graduationYear: '2029',
        emailVerified: true,
        verificationStatus: 'Verified',
        isDemo: true,
        createdAt: isoDaysAgo(12),
      },
      {
        id: 'stu_priya',
        fullName: 'Priya Nair',
        collegeEmail: 'priya.nair@iitb.ac.in',
        studentId: '23B0635',
        department: 'Chemical Engineering',
        graduationYear: '2027',
        emailVerified: true,
        verificationStatus: 'Verified',
        isDemo: true,
        createdAt: isoDaysAgo(140),
      },
      {
        id: 'stu_rohan',
        fullName: 'Rohan Kulkarni',
        collegeEmail: 'rohan.kulkarni@iitb.ac.in',
        studentId: '24B0308',
        department: 'Civil Engineering',
        graduationYear: '2028',
        emailVerified: false,
        verificationCode: '482910',
        verificationStatus: 'Pending Verification',
        isDemo: true,
        createdAt: isoDaysAgo(3),
      },
    ];

    this.users = demoUsers;

    const nowIso = new Date().toISOString();
    const todayStr = daysFromToday(0);

    const demoItems: CampusItem[] = [
      {
        id: 'item_charger_samsung',
        ownerId: 'stu_ananya',
        ownerName: 'Ananya Verma',
        ownerVerified: true,
        title: 'Samsung 25W PD Fast Charger',
        category: 'Charger',
        brand: 'Samsung',
        model: 'EP-TA800 USB-C 25W',
        description:
          'Original 25W USB-C super fast wall adapter with braided Type-C to Type-C cable. Ideal for quick library charge sessions.',
        condition: 'Like New',
        isAvailable: true,
        preferredDuration: '1-2 days',
        additionalInstructions: 'Pickup near Central Library Lobby. Please return cable velcroed neatly.',
        imageUrl: '/src/assets/images/cat_charger_1795812488790.jpg',
        priceEstimate: {
          detectedProduct: 'Samsung 25W PD Fast Charger',
          brand: 'Samsung',
          model: '25W Fast Charger',
          estimatedValueInr: 800,
          priceSource: 'AI Market Benchmark (Indian Retail Refurbished/New Adjusted)',
          lastPriceCheckDate: todayStr,
          confidenceLevel: 'High',
          statusLabel: 'AI Estimated',
          reasoning: 'Like New condition adjusted ~25% below current ₹1,099 new retail listing.',
        },
        isDemo: true,
        createdAt: isoDaysAgo(40),
        updatedAt: nowIso,
      },
      {
        id: 'item_calc_casio',
        ownerId: 'stu_ananya',
        ownerName: 'Ananya Verma',
        ownerVerified: true,
        title: 'Casio FX-991EX Scientific Calculator',
        category: 'Calculator',
        brand: 'Casio',
        model: 'FX-991EX ClassWiz',
        description:
          'Non-programmable 552-function scientific calculator approved for university mid-sem and end-sem exams.',
        condition: 'Good',
        isAvailable: true,
        preferredDuration: '1-3 days',
        additionalInstructions: 'Includes slide-on protective hard case. Reset memory before returning.',
        imageUrl: '/src/assets/images/cat_calculator_1795812490318.jpg',
        priceEstimate: {
          detectedProduct: 'Casio ClassWiz FX-991EX Scientific Calculator',
          brand: 'Casio',
          model: 'FX-991EX',
          estimatedValueInr: 1150,
          priceSource: 'AI Market Benchmark (Student Resale & Retail Adjusted)',
          lastPriceCheckDate: todayStr,
          confidenceLevel: 'High',
          statusLabel: 'AI Estimated',
          reasoning: 'Good condition secondary market benchmark vs ₹1,595 MRP.',
        },
        isDemo: true,
        createdAt: isoDaysAgo(32),
        updatedAt: nowIso,
      },
      {
        id: 'item_umbrella_wildcraft',
        ownerId: 'stu_rahul',
        ownerName: 'Rahul Sharma',
        ownerVerified: true,
        title: 'Wildcraft Windproof Folding Umbrella',
        category: 'Umbrella',
        brand: 'Wildcraft',
        model: 'Compact 3-Fold Windproof',
        description:
          'Sturdy 3-fold compact monsoon umbrella with auto-open button and quick-dry canopy.',
        condition: 'Like New',
        isAvailable: true,
        preferredDuration: '1-2 days',
        additionalInstructions: 'Dry open for 20 minutes before folding back into sleeve.',
        imageUrl: '/src/assets/images/cat_umbrella_1795812489289.jpg',
        priceEstimate: {
          detectedProduct: 'Compact Windproof 3-Fold Umbrella',
          brand: 'Wildcraft',
          model: 'Compact 3-Fold',
          estimatedValueInr: 480,
          priceSource: 'AI Market Benchmark (Campus Gear Comparable)',
          lastPriceCheckDate: todayStr,
          confidenceLevel: 'Medium',
          statusLabel: 'AI Estimated',
          reasoning: 'Estimated from comparable compact windproof umbrellas in Like New condition.',
        },
        isDemo: true,
        createdAt: isoDaysAgo(25),
        updatedAt: nowIso,
      },
      {
        id: 'item_labcoat_chem',
        ownerId: 'stu_priya',
        ownerName: 'Priya Nair',
        ownerVerified: true,
        title: '100% Cotton Chemistry Lab Coat (Size M)',
        category: 'Lab Coat',
        brand: 'Campus Apparel',
        model: 'Full-Sleeve Snap Button Coat',
        description:
          'Freshly laundered heavy cotton lab coat suitable for chemistry, bio, and workshop practical sessions.',
        condition: 'Good',
        isAvailable: true,
        preferredDuration: '1-4 days',
        additionalInstructions: 'Avoid harsh acid stains; return folded.',
        imageUrl: '/src/assets/images/cat_lab_coat_1795812490383.jpg',
        priceEstimate: {
          detectedProduct: 'White Cotton Laboratory Coat',
          brand: 'Generic / Unbranded',
          model: 'Standard Student Lab Coat',
          estimatedValueInr: null,
          priceSource: 'Unverified Generic Apparel',
          lastPriceCheckDate: todayStr,
          confidenceLevel: 'Unavailable',
          statusLabel: 'Price Not Available',
          reasoning: 'Generic campus lab coats vary widely in fabric weight; fair value can be mutually agreed if needed.',
        },
        isDemo: true,
        createdAt: isoDaysAgo(20),
        updatedAt: nowIso,
      },
      {
        id: 'item_notes_mechanics',
        ownerId: 'stu_rahul',
        ownerName: 'Rahul Sharma',
        ownerVerified: true,
        title: 'Engineering Mechanics & Thermodynamics Notes',
        category: 'Notes',
        brand: 'Handwritten',
        model: 'Sem 3 Complete Spiral Bound',
        description:
          'Clean handwritten lecture notes with solved tutorial sheets, free-body diagrams, and formula index for ME201.',
        condition: 'Good',
        isAvailable: true,
        preferredDuration: '2-5 days',
        additionalInstructions: 'Do not write on pages or tear tutorial sheets. Highlighters not allowed.',
        imageUrl: '/src/assets/images/cat_notes_1795812489880.jpg',
        priceEstimate: {
          detectedProduct: 'Handwritten Spiral-Bound Lecture Notes',
          brand: 'Student Authored',
          model: 'ME201 Spiral Notebook',
          estimatedValueInr: null,
          priceSource: 'Personal Academic Material',
          lastPriceCheckDate: todayStr,
          confidenceLevel: 'Unavailable',
          statusLabel: 'Price Not Available',
          reasoning: 'Handwritten notes do not have a standard retail price; mutually agree on photocopy/replacement terms if lost.',
        },
        isDemo: true,
        createdAt: isoDaysAgo(18),
        updatedAt: nowIso,
      },
      {
        id: 'item_charger_apple',
        ownerId: 'stu_kabir',
        ownerName: 'Kabir Mehta',
        ownerVerified: true,
        title: 'Apple 20W USB-C Power Adapter',
        category: 'Charger',
        brand: 'Apple',
        model: 'A2305 20W',
        description:
          'Compact Apple 20W USB-C adapter (adapter block only, bring your own cable or ask in chat for USB-C to Lightning).',
        condition: 'Brand New',
        isAvailable: true,
        preferredDuration: '1 day',
        additionalInstructions: 'Hostel 4 wing B pickup after 5 PM or Lecture Hall Complex before noon.',
        imageUrl: '/src/assets/images/cat_charger_1795812488790.jpg',
        priceEstimate: {
          detectedProduct: 'Apple 20W USB-C Power Adapter',
          brand: 'Apple',
          model: 'A2305',
          estimatedValueInr: 1550,
          priceSource: 'AI Market Benchmark (Indian Retail Adjusted)',
          lastPriceCheckDate: todayStr,
          confidenceLevel: 'High',
          statusLabel: 'AI Estimated',
          reasoning: 'Brand New condition benchmarked against ₹1,900 retail price.',
        },
        isDemo: true,
        createdAt: isoDaysAgo(5),
        updatedAt: nowIso,
      },
    ];

    this.items = demoItems;

    // Seed transactions so Rahul has exact stats:
    // Total Borrowed: 15 | Returned: 13 (On Time: 11, Late: 2) | Currently Pending: 2 | Overdue: 0
    const txs: BorrowTransaction[] = [];

    for (let i = 1; i <= 11; i++) {
      const start = daysFromToday(-(150 - i * 8));
      const expected = daysFromToday(-(147 - i * 8));
      const actual = daysFromToday(-(148 - i * 8));
      txs.push({
        id: `tx_rahul_ontime_${i}`,
        itemId: i % 2 === 0 ? 'item_calc_casio' : 'item_charger_samsung',
        itemName: i % 2 === 0 ? 'Casio FX-991EX Scientific Calculator' : 'Samsung 25W PD Fast Charger',
        itemCategory: i % 2 === 0 ? 'Calculator' : 'Charger',
        itemImageUrl:
          i % 2 === 0
            ? '/src/assets/images/cat_calculator_1795812490318.jpg'
            : '/src/assets/images/cat_charger_1795812488790.jpg',
        ownerId: 'stu_ananya',
        ownerName: 'Ananya Verma',
        borrowerId: 'stu_rahul',
        borrowerName: 'Rahul Sharma',
        startDate: start,
        expectedReturnDate: expected,
        actualReturnDate: actual,
        purpose: i % 2 === 0 ? 'Quiz / Lab calculation session' : 'Emergency phone charging in library',
        status: 'Returned',
        agreement: {
          itemId: i % 2 === 0 ? 'item_calc_casio' : 'item_charger_samsung',
          itemName: i % 2 === 0 ? 'Casio FX-991EX Scientific Calculator' : 'Samsung 25W PD Fast Charger',
          itemImageUrl:
            i % 2 === 0
              ? '/src/assets/images/cat_calculator_1795812490318.jpg'
              : '/src/assets/images/cat_charger_1795812488790.jpg',
          conditionBeforeBorrowing: i % 2 === 0 ? 'Good' : 'Like New',
          brand: i % 2 === 0 ? 'Casio' : 'Samsung',
          model: i % 2 === 0 ? 'FX-991EX' : 'EP-TA800',
          estimatedReplacementValueInr: i % 2 === 0 ? 1150 : 800,
          agreedReplacementValueInr: i % 2 === 0 ? 1150 : 800,
          startDate: start,
          expectedReturnDate: expected,
          purpose: 'Academic campus need',
          additionalInstructions: 'Return in same condition.',
          replacementPolicyAccepted: true,
          borrowerConfirmed: true,
          borrowerConfirmedAt: isoDaysAgo(150 - i * 8),
          ownerConfirmed: true,
          ownerConfirmedAt: isoDaysAgo(150 - i * 8),
        },
        borrowerMarkedReturnedAt: isoDaysAgo(148 - i * 8),
        ownerConfirmedReturnAt: isoDaysAgo(148 - i * 8),
        ownerRatingForBorrower: 5,
        ownerFeedbackForBorrower: i === 11 ? 'Super punctual and returned the calculator spotless.' : undefined,
        isDemo: true,
        createdAt: isoDaysAgo(151 - i * 8),
      });
    }

    for (let i = 1; i <= 2; i++) {
      const start = daysFromToday(-(45 - i * 10));
      const expected = daysFromToday(-(43 - i * 10));
      const actual = daysFromToday(-(42 - i * 10)); // 1 day late
      txs.push({
        id: `tx_rahul_late_${i}`,
        itemId: 'item_labcoat_chem',
        itemName: '100% Cotton Chemistry Lab Coat (Size M)',
        itemCategory: 'Lab Coat',
        itemImageUrl: '/src/assets/images/cat_lab_coat_1795812490383.jpg',
        ownerId: 'stu_priya',
        ownerName: 'Priya Nair',
        borrowerId: 'stu_rahul',
        borrowerName: 'Rahul Sharma',
        startDate: start,
        expectedReturnDate: expected,
        actualReturnDate: actual,
        purpose: 'Workshop practical class',
        status: 'Returned',
        agreement: {
          itemId: 'item_labcoat_chem',
          itemName: '100% Cotton Chemistry Lab Coat (Size M)',
          itemImageUrl: '/src/assets/images/cat_lab_coat_1795812490383.jpg',
          conditionBeforeBorrowing: 'Good',
          brand: 'Campus Apparel',
          model: 'Full-Sleeve Snap Button Coat',
          estimatedReplacementValueInr: null,
          agreedReplacementValueInr: 450,
          startDate: start,
          expectedReturnDate: expected,
          purpose: 'Workshop practical class',
          additionalInstructions: 'Return folded after lab.',
          replacementPolicyAccepted: true,
          borrowerConfirmed: true,
          borrowerConfirmedAt: isoDaysAgo(45 - i * 10),
          ownerConfirmed: true,
          ownerConfirmedAt: isoDaysAgo(45 - i * 10),
        },
        borrowerMarkedReturnedAt: isoDaysAgo(42 - i * 10),
        ownerConfirmedReturnAt: isoDaysAgo(42 - i * 10),
        ownerRatingForBorrower: 4,
        ownerFeedbackForBorrower: 'Returned washed and folded, 1 day after expected date.',
        isDemo: true,
        createdAt: isoDaysAgo(46 - i * 10),
      });
    }

    // Rahul's 2 Currently Pending active borrowings (due in future -> Pending Return, NOT Overdue)
    txs.push({
      id: 'tx_rahul_pending_1',
      itemId: 'item_charger_samsung',
      itemName: 'Samsung 25W PD Fast Charger',
      itemCategory: 'Charger',
      itemImageUrl: '/src/assets/images/cat_charger_1795812488790.jpg',
      ownerId: 'stu_ananya',
      ownerName: 'Ananya Verma',
      borrowerId: 'stu_rahul',
      borrowerName: 'Rahul Sharma',
      startDate: daysFromToday(-1),
      expectedReturnDate: daysFromToday(1), // Due tomorrow -> approaching reminder!
      purpose: 'Laptop/tablet backup charging for project sprint',
      status: 'Active',
      agreement: {
        itemId: 'item_charger_samsung',
        itemName: 'Samsung 25W PD Fast Charger',
        itemImageUrl: '/src/assets/images/cat_charger_1795812488790.jpg',
        conditionBeforeBorrowing: 'Like New',
        brand: 'Samsung',
        model: 'EP-TA800 USB-C 25W',
        estimatedReplacementValueInr: 800,
        agreedReplacementValueInr: 800,
        startDate: daysFromToday(-1),
        expectedReturnDate: daysFromToday(1),
        purpose: 'Laptop/tablet backup charging for project sprint',
        additionalInstructions: 'Pickup near Central Library Lobby.',
        replacementPolicyAccepted: true,
        borrowerConfirmed: true,
        borrowerConfirmedAt: isoDaysAgo(1),
        ownerConfirmed: true,
        ownerConfirmedAt: isoDaysAgo(1),
      },
      isDemo: true,
      createdAt: isoDaysAgo(1),
    });

    txs.push({
      id: 'tx_rahul_pending_2',
      itemId: 'item_calc_casio',
      itemName: 'Casio FX-991EX Scientific Calculator',
      itemCategory: 'Calculator',
      itemImageUrl: '/src/assets/images/cat_calculator_1795812490318.jpg',
      ownerId: 'stu_ananya',
      ownerName: 'Ananya Verma',
      borrowerId: 'stu_rahul',
      borrowerName: 'Rahul Sharma',
      startDate: daysFromToday(0),
      expectedReturnDate: daysFromToday(3),
      purpose: 'Thermodynamics mid-semester examination',
      status: 'Active',
      agreement: {
        itemId: 'item_calc_casio',
        itemName: 'Casio FX-991EX Scientific Calculator',
        itemImageUrl: '/src/assets/images/cat_calculator_1795812490318.jpg',
        conditionBeforeBorrowing: 'Good',
        brand: 'Casio',
        model: 'FX-991EX ClassWiz',
        estimatedReplacementValueInr: 1150,
        agreedReplacementValueInr: 1150,
        startDate: daysFromToday(0),
        expectedReturnDate: daysFromToday(3),
        purpose: 'Thermodynamics mid-semester examination',
        additionalInstructions: 'Includes slide-on protective hard case.',
        replacementPolicyAccepted: true,
        borrowerConfirmed: true,
        borrowerConfirmedAt: nowIso,
        ownerConfirmed: true,
        ownerConfirmedAt: nowIso,
      },
      isDemo: true,
      createdAt: nowIso,
    });

    // Ananya's Good Standing history (6 returned on time)
    for (let i = 1; i <= 6; i++) {
      txs.push({
        id: `tx_ananya_ontime_${i}`,
        itemId: 'item_umbrella_wildcraft',
        itemName: 'Wildcraft Windproof Folding Umbrella',
        itemCategory: 'Umbrella',
        itemImageUrl: '/src/assets/images/cat_umbrella_1795812489289.jpg',
        ownerId: 'stu_rahul',
        ownerName: 'Rahul Sharma',
        borrowerId: 'stu_ananya',
        borrowerName: 'Ananya Verma',
        startDate: daysFromToday(-(80 - i * 10)),
        expectedReturnDate: daysFromToday(-(78 - i * 10)),
        actualReturnDate: daysFromToday(-(78 - i * 10)),
        purpose: 'Monsoon walk across campus',
        status: 'Returned',
        agreement: {
          itemId: 'item_umbrella_wildcraft',
          itemName: 'Wildcraft Windproof Folding Umbrella',
          itemImageUrl: '/src/assets/images/cat_umbrella_1795812489289.jpg',
          conditionBeforeBorrowing: 'Like New',
          brand: 'Wildcraft',
          model: 'Compact 3-Fold Windproof',
          estimatedReplacementValueInr: 480,
          agreedReplacementValueInr: 480,
          startDate: daysFromToday(-(80 - i * 10)),
          expectedReturnDate: daysFromToday(-(78 - i * 10)),
          purpose: 'Monsoon walk across campus',
          additionalInstructions: 'Dry open before folding.',
          replacementPolicyAccepted: true,
          borrowerConfirmed: true,
          borrowerConfirmedAt: isoDaysAgo(80 - i * 10),
          ownerConfirmed: true,
          ownerConfirmedAt: isoDaysAgo(80 - i * 10),
        },
        borrowerMarkedReturnedAt: isoDaysAgo(78 - i * 10),
        ownerConfirmedReturnAt: isoDaysAgo(78 - i * 10),
        ownerRatingForBorrower: 5,
        ownerFeedbackForBorrower: i === 6 ? 'Always returns items dry and ahead of schedule.' : undefined,
        isDemo: true,
        createdAt: isoDaysAgo(81 - i * 10),
      });
    }

    // Priya's Overdue transaction example
    txs.push({
      id: 'tx_priya_overdue_1',
      itemId: 'item_notes_mechanics',
      itemName: 'Engineering Mechanics & Thermodynamics Notes',
      itemCategory: 'Notes',
      itemImageUrl: '/src/assets/images/cat_notes_1795812489880.jpg',
      ownerId: 'stu_rahul',
      ownerName: 'Rahul Sharma',
      borrowerId: 'stu_priya',
      borrowerName: 'Priya Nair',
      startDate: daysFromToday(-6),
      expectedReturnDate: daysFromToday(-2), // 2 days overdue!
      purpose: 'Reference for fluid mechanics assignment',
      status: 'Overdue',
      agreement: {
        itemId: 'item_notes_mechanics',
        itemName: 'Engineering Mechanics & Thermodynamics Notes',
        itemImageUrl: '/src/assets/images/cat_notes_1795812489880.jpg',
        conditionBeforeBorrowing: 'Good',
        brand: 'Handwritten',
        model: 'Sem 3 Complete Spiral Bound',
        estimatedReplacementValueInr: null,
        agreedReplacementValueInr: 300,
        startDate: daysFromToday(-6),
        expectedReturnDate: daysFromToday(-2),
        purpose: 'Reference for fluid mechanics assignment',
        additionalInstructions: 'Do not write on pages.',
        replacementPolicyAccepted: true,
        borrowerConfirmed: true,
        borrowerConfirmedAt: isoDaysAgo(6),
        ownerConfirmed: true,
        ownerConfirmedAt: isoDaysAgo(6),
      },
      isDemo: true,
      createdAt: isoDaysAgo(6),
    });

    // Pending incoming request from Kabir to Rahul (so Rahul can test Accept/Reject + Agreement!)
    txs.push({
      id: 'tx_kabir_request_1',
      itemId: 'item_umbrella_wildcraft',
      itemName: 'Wildcraft Windproof Folding Umbrella',
      itemCategory: 'Umbrella',
      itemImageUrl: '/src/assets/images/cat_umbrella_1795812489289.jpg',
      ownerId: 'stu_rahul',
      ownerName: 'Rahul Sharma',
      borrowerId: 'stu_kabir',
      borrowerName: 'Kabir Mehta',
      startDate: daysFromToday(1),
      expectedReturnDate: daysFromToday(2),
      purpose: 'Forecast shows heavy evening rain during lab hours',
      optionalMessage: 'I can pick it up near Academic Block 2 at 1:30 PM.',
      status: 'Requested',
      agreement: {
        itemId: 'item_umbrella_wildcraft',
        itemName: 'Wildcraft Windproof Folding Umbrella',
        itemImageUrl: '/src/assets/images/cat_umbrella_1795812489289.jpg',
        conditionBeforeBorrowing: 'Like New',
        brand: 'Wildcraft',
        model: 'Compact 3-Fold Windproof',
        estimatedReplacementValueInr: 480,
        agreedReplacementValueInr: 480,
        startDate: daysFromToday(1),
        expectedReturnDate: daysFromToday(2),
        purpose: 'Forecast shows heavy evening rain during lab hours',
        additionalInstructions: 'Dry open for 20 minutes before folding back into sleeve.',
        replacementPolicyAccepted: true,
        borrowerConfirmed: true,
        borrowerConfirmedAt: nowIso,
        ownerConfirmed: false,
      },
      isDemo: true,
      createdAt: nowIso,
    });

    // Historical transaction for Resolved Dispute demonstration
    txs.push({
      id: 'tx_resolved_dispute_demo',
      itemId: 'item_charger_apple',
      itemName: 'Apple 20W USB-C Power Adapter',
      itemCategory: 'Charger',
      itemImageUrl: '/src/assets/images/cat_charger_1795812488790.jpg',
      ownerId: 'stu_ananya',
      ownerName: 'Ananya Verma',
      borrowerId: 'stu_priya',
      borrowerName: 'Priya Nair',
      startDate: daysFromToday(-30),
      expectedReturnDate: daysFromToday(-28),
      actualReturnDate: daysFromToday(-28),
      purpose: 'iPad study session',
      status: 'Returned',
      agreement: {
        itemId: 'item_charger_apple',
        itemName: 'Apple 20W USB-C Power Adapter',
        itemImageUrl: '/src/assets/images/cat_charger_1795812488790.jpg',
        conditionBeforeBorrowing: 'Like New',
        brand: 'Apple',
        model: 'A2305',
        estimatedReplacementValueInr: 1450,
        agreedReplacementValueInr: 1450,
        startDate: daysFromToday(-30),
        expectedReturnDate: daysFromToday(-28),
        purpose: 'iPad study session',
        additionalInstructions: 'Handle prongs carefully.',
        replacementPolicyAccepted: true,
        borrowerConfirmed: true,
        borrowerConfirmedAt: isoDaysAgo(30),
        ownerConfirmed: true,
        ownerConfirmedAt: isoDaysAgo(30),
      },
      borrowerMarkedReturnedAt: isoDaysAgo(28),
      ownerConfirmedReturnAt: isoDaysAgo(26),
      ownerRatingForBorrower: 4,
      ownerFeedbackForBorrower: 'Misunderstanding cleared after condition photo review.',
      isDemo: true,
      createdAt: isoDaysAgo(30),
    });

    this.transactions = txs;

    // Seed 1 Resolved Dispute + 1 Unresolved Dispute
    this.disputes = [
      {
        id: 'disp_resolved_1',
        transactionId: 'tx_resolved_dispute_demo',
        itemId: 'item_charger_apple',
        itemName: 'Apple 20W USB-C Power Adapter',
        reporterId: 'stu_ananya',
        reporterName: 'Ananya Verma',
        respondentId: 'stu_priya',
        respondentName: 'Priya Nair',
        reason: 'Item Damaged',
        description: 'Noticed a minor scuff mark near the USB-C port upon return.',
        reporterEvidence: 'Pre-borrow vs post-borrow photo comparison.',
        respondentExplanation: 'Scuff was already visible in the initial handover note; adapter charges at full 20W speed.',
        respondentEvidence: 'Handover check message timestamped before pickup.',
        status: 'Resolved',
        compensationOption: 'No Compensation Required',
        resolutionSummary:
          'Verified pre-existing cosmetic mark and functional charging test. No penalty applied to borrower reliability record.',
        resolvedByAdmin: 'Campus Moderator',
        resolvedAt: isoDaysAgo(26),
        isDemo: true,
        createdAt: isoDaysAgo(28),
      },
      {
        id: 'disp_unresolved_1',
        transactionId: 'tx_priya_overdue_1',
        itemId: 'item_notes_mechanics',
        itemName: 'Engineering Mechanics & Thermodynamics Notes',
        reporterId: 'stu_rahul',
        reporterName: 'Rahul Sharma',
        respondentId: 'stu_priya',
        respondentName: 'Priya Nair',
        reason: 'Item Not Returned',
        description: 'Return date passed 2 days ago and exam prep starts this week.',
        reporterEvidence: 'Borrow agreement expected return date.',
        status: 'Unresolved',
        isDemo: true,
        createdAt: isoDaysAgo(1),
      },
    ];

    this.messages = [
      {
        id: 'msg_1',
        threadKey: 'item_charger_samsung:stu_ananya:stu_rahul',
        itemId: 'item_charger_samsung',
        itemName: 'Samsung 25W PD Fast Charger',
        senderId: 'stu_rahul',
        senderName: 'Rahul Sharma',
        recipientId: 'stu_ananya',
        recipientName: 'Ananya Verma',
        body: 'Hi Ananya, thanks for approving! I will drop the charger back at Central Library Desk around 4 PM tomorrow.',
        isDemo: true,
        createdAt: isoDaysAgo(1),
      },
      {
        id: 'msg_2',
        threadKey: 'item_charger_samsung:stu_ananya:stu_rahul',
        itemId: 'item_charger_samsung',
        itemName: 'Samsung 25W PD Fast Charger',
        senderId: 'stu_ananya',
        senderName: 'Ananya Verma',
        recipientId: 'stu_rahul',
        recipientName: 'Rahul Sharma',
        body: 'Sounds good Rahul! Just ping me here when you reach the ground floor reading room.',
        isDemo: true,
        createdAt: isoDaysAgo(1),
      },
    ];

    this.notifications = [
      {
        id: 'notif_1',
        userId: 'stu_rahul',
        type: 'due_soon',
        title: 'Return due tomorrow',
        message: 'Samsung 25W PD Fast Charger is due back to Ananya Verma tomorrow.',
        read: false,
        relatedItemId: 'item_charger_samsung',
        createdAt: nowIso,
      },
      {
        id: 'notif_2',
        userId: 'stu_rahul',
        type: 'request_received',
        title: 'New borrow request received',
        message: 'Kabir Mehta requested Wildcraft Windproof Folding Umbrella.',
        read: false,
        relatedItemId: 'item_umbrella_wildcraft',
        createdAt: nowIso,
      },
      {
        id: 'notif_3',
        userId: 'stu_priya',
        type: 'overdue',
        title: 'Item marked Overdue',
        message: 'Engineering Mechanics & Thermodynamics Notes passed its return date. Please coordinate return with Rahul Sharma.',
        read: false,
        relatedItemId: 'item_notes_mechanics',
        createdAt: isoDaysAgo(1),
      },
    ];

    this.adminAuditLogs = [
      {
        id: 'audit_1',
        action: 'Resolved Dispute',
        targetType: 'Dispute',
        targetId: 'disp_resolved_1',
        details: 'Closed scuff report after pre-existing condition verification; no reliability penalty applied.',
        performedBy: 'Campus Moderator (DEMO)',
        createdAt: isoDaysAgo(26),
      },
    ];
  }

  refreshOverdueStatuses(): void {
    const todayStr = daysFromToday(0);
    for (const tx of this.transactions) {
      if (tx.status === 'Active' && tx.expectedReturnDate < todayStr) {
        tx.status = 'Overdue';
        const alreadyNotified = this.notifications.some(
          (n) => n.type === 'overdue' && n.relatedItemId === tx.itemId && n.userId === tx.borrowerId
        );
        if (!alreadyNotified) {
          const nowIso = new Date().toISOString();
          this.notifications.unshift(
            {
              id: `notif_${crypto.randomUUID()}`,
              userId: tx.borrowerId,
              type: 'overdue',
              title: 'Borrowing Overdue',
              message: `${tx.itemName} passed its expected return date (${tx.expectedReturnDate}). Please mark as returned once handed over.`,
              read: false,
              relatedItemId: tx.itemId,
              createdAt: nowIso,
            },
            {
              id: `notif_${crypto.randomUUID()}`,
              userId: tx.ownerId,
              type: 'overdue',
              title: 'Item Overdue',
              message: `${tx.itemName} borrowed by ${tx.borrowerName} is now past its expected return date.`,
              read: false,
              relatedItemId: tx.itemId,
              createdAt: nowIso,
            }
          );
        }
      }
    }
  }

  computeTrustStats(userId: string): TrustStats {
    this.refreshOverdueStatuses();
    const userTxs = this.transactions.filter(
      (t) =>
        t.borrowerId === userId &&
        ['Active', 'Return Pending Confirmation', 'Returned', 'Overdue', 'Disputed'].includes(t.status)
    );

    const totalBorrowed = userTxs.length;
    const returnedTxs = userTxs.filter((t) => t.status === 'Returned');
    const successfullyReturned = returnedTxs.length;
    const returnedOnTime = returnedTxs.filter(
      (t) => t.actualReturnDate && t.actualReturnDate <= t.expectedReturnDate
    ).length;
    const returnedLate = returnedTxs.filter(
      (t) => t.actualReturnDate && t.actualReturnDate > t.expectedReturnDate
    ).length;

    const currentlyPending = userTxs.filter(
      (t) => t.status === 'Active' || t.status === 'Return Pending Confirmation'
    ).length;
    const overdueItems = userTxs.filter((t) => t.status === 'Overdue').length;

    const unresolvedDisputes = this.disputes.filter(
      (d) =>
        (d.reporterId === userId || d.respondentId === userId) &&
        (d.status === 'Unresolved' || d.status === 'Under Review')
    ).length;

    // Confirmed transactions (returned as borrower or owner)
    const completedTransactions = this.transactions.filter(
      (t) => (t.borrowerId === userId || t.ownerId === userId) && t.status === 'Returned'
    ).length;

    const ratings = userTxs
      .map((t) => t.ownerRatingForBorrower)
      .filter((r): r is number => typeof r === 'number');

    const averageRating =
      ratings.length > 0
        ? Math.round((ratings.reduce((acc, r) => acc + r, 0) / ratings.length) * 10) / 10
        : null;

    let standingLabel: TrustStandingLabel = 'Good Standing';
    if (totalBorrowed === 0 && completedTransactions === 0) {
      standingLabel = 'New User';
    } else if (unresolvedDisputes > 0) {
      standingLabel = 'Disputed';
    } else if (overdueItems > 0) {
      standingLabel = 'Overdue';
    } else if (currentlyPending > 0) {
      standingLabel = 'Pending Return';
    } else {
      standingLabel = 'Good Standing';
    }

    const reliabilityPercent =
      successfullyReturned > 0
        ? Math.round((returnedOnTime / successfullyReturned) * 100)
        : null;

    return {
      totalBorrowed,
      successfullyReturned,
      returnedOnTime,
      returnedLate,
      currentlyPending,
      overdueItems,
      unresolvedDisputes,
      completedTransactions,
      averageRating,
      ratingCount: ratings.length,
      standingLabel,
      reliabilityPercent,
    };
  }

  toPublicProfile(user: StoredUser): StudentPublicProfile {
    const feedback = this.transactions
      .filter(
        (t) =>
          t.borrowerId === user.id &&
          t.status === 'Returned' &&
          typeof t.ownerRatingForBorrower === 'number' &&
          t.ownerFeedbackForBorrower
      )
      .slice(0, 4)
      .map((t) => ({
        id: t.id,
        rating: t.ownerRatingForBorrower as number,
        comment: t.ownerFeedbackForBorrower as string,
        reviewerName: t.ownerName,
        createdAt: t.ownerConfirmedReturnAt || t.createdAt,
      }));

    return {
      id: user.id,
      fullName: user.fullName,
      department: user.department,
      graduationYear: user.graduationYear,
      avatarUrl: user.avatarUrl,
      verificationStatus: user.verificationStatus,
      isDemo: user.isDemo,
      trustStats: this.computeTrustStats(user.id),
      recentFeedback: feedback,
    };
  }

  toPrivateProfile(user: StoredUser): StudentPrivateProfile {
    return {
      ...this.toPublicProfile(user),
      collegeEmail: user.collegeEmail,
      studentId: user.studentId,
      emailVerified: user.emailVerified,
      verificationCodePreview: user.emailVerified ? undefined : user.verificationCode,
      createdAt: user.createdAt,
    };
  }

  getActiveBorrowCount(userId: string): number {
    this.refreshOverdueStatuses();
    return this.transactions.filter(
      (t) =>
        t.borrowerId === userId &&
        ['Active', 'Return Pending Confirmation', 'Overdue', 'Disputed'].includes(t.status)
    ).length;
  }

  hasOverlappingBooking(itemId: string, startDate: string, endDate: string, excludeTxId?: string): boolean {
    return this.transactions.some((t) => {
      if (t.itemId !== itemId) return false;
      if (excludeTxId && t.id === excludeTxId) return false;
      if (!['Active', 'Return Pending Confirmation', 'Overdue', 'Disputed'].includes(t.status)) {
        return false;
      }
      return !(endDate < t.startDate || startDate > t.expectedReturnDate);
    });
  }

  getPlatformStats(): PlatformStats {
    this.refreshOverdueStatuses();
    return {
      totalStudents: this.users.length,
      verifiedStudents: this.users.filter((u) => u.verificationStatus === 'Verified').length,
      totalItems: this.items.length,
      availableItems: this.items.filter((i) => i.isAvailable).length,
      activeTransactions: this.transactions.filter((t) =>
        ['Active', 'Return Pending Confirmation'].includes(t.status)
      ).length,
      overdueTransactions: this.transactions.filter((t) => t.status === 'Overdue').length,
      unresolvedDisputes: this.disputes.filter(
        (d) => d.status === 'Unresolved' || d.status === 'Under Review'
      ).length,
      resolvedDisputes: this.disputes.filter(
        (d) => d.status === 'Resolved' || d.status === 'Referred to College Grievance Authority'
      ).length,
      maxActiveBorrowLimit: this.maxActiveBorrowLimit,
    };
  }

  addAuditLog(
    action: string,
    targetType: AdminAuditRecord['targetType'],
    targetId: string,
    details: string,
    performedBy: string
  ): void {
    this.adminAuditLogs.unshift({
      id: `audit_${crypto.randomUUID()}`,
      action,
      targetType,
      targetId,
      details,
      performedBy,
      createdAt: new Date().toISOString(),
    });
  }

  getCategoryList(): ItemCategory[] {
    return ['Charger', 'Umbrella', 'Notes', 'Lab Coat', 'Calculator'];
  }
}

export const store = new BorrowBuddyStore();
