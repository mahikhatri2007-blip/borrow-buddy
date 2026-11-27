import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import {
  ALLOWED_CATEGORIES,
  DISPUTE_REASONS,
  ITEM_CONDITIONS,
} from './src/types/borrowbuddy.ts';
import type {
  BorrowTransaction,
  CampusItem,
  DisputeReason,
  DisputeRecord,
  ItemCategory,
  ItemCondition,
  PriceEstimateInfo,
} from './src/types/borrowbuddy.ts';
import {
  createSessionToken,
  hashPassword,
  store,
  verifyPassword,
} from './server/store.ts';
import type { SessionRecord, StoredUser } from './server/store.ts';

interface AuthRequest extends Request {
  session?: SessionRecord;
  currentUser?: StoredUser;
}

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function isSafeImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('/src/assets/images/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(url)) return true;
  return false;
}

function isValidCollegeEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  const basicFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  if (!basicFormat) return false;
  // Require academic/college domain patterns for student verification integrity
  return (
    trimmed.endsWith('.edu') ||
    trimmed.endsWith('.ac.in') ||
    trimmed.endsWith('.edu.in') ||
    trimmed.includes('college') ||
    trimmed.includes('univ') ||
    trimmed.includes('iit') ||
    trimmed.includes('nit')
  );
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function requireStudentAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const session = store.sessions.get(token);
  if (!session || session.expiresAt < Date.now() || session.role !== 'student' || !session.userId) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const user = store.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  req.session = session;
  req.currentUser = user;
  next();
}

function requireAdminAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const session = store.sessions.get(token);
  if (!session || session.expiresAt < Date.now() || session.role !== 'admin') {
    res.status(401).json({ error: 'Admin session expired or unauthorized.' });
    return;
  }
  req.session = session;
  next();
}

function createApp() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Health & public platform config
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, maxActiveBorrowLimit: store.maxActiveBorrowLimit });
  });

  // Public Demo Student Roster (ONLY non-sensitive public profiles for Demo Sign-In selector)
  app.get('/api/demo/students', (_req, res) => {
    const demoStudents = store.users
      .filter((u) => u.isDemo)
      .map((u) => store.toPublicProfile(u));
    res.json({ students: demoStudents });
  });

  // AUTH ROUTES
  app.post('/api/auth/demo-login', (req, res) => {
    const { userId } = req.body ?? {};
    if (typeof userId !== 'string') {
      res.status(400).json({ error: 'Demo student selection is required.' });
      return;
    }
    const user = store.users.find((u) => u.id === userId && u.isDemo);
    if (!user) {
      res.status(404).json({ error: 'Demo student account not found.' });
      return;
    }
    const token = createSessionToken();
    store.sessions.set(token, {
      token,
      role: 'student',
      userId: user.id,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    res.json({ token, user: store.toPrivateProfile(user) });
  });

  app.post('/api/auth/register', (req, res) => {
    const {
      fullName,
      collegeEmail,
      studentId,
      password,
      confirmPassword,
      department,
      graduationYear,
      avatarUrl,
    } = req.body ?? {};

    if (
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      typeof collegeEmail !== 'string' ||
      typeof studentId !== 'string' ||
      studentId.trim().length < 3 ||
      typeof password !== 'string' ||
      password.length < 8
    ) {
      res.status(400).json({
        error: 'Full name, valid college email, student ID, and password (8+ chars) are required.',
      });
      return;
    }

    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const normalizedEmail = collegeEmail.trim().toLowerCase();
    if (!isValidCollegeEmail(normalizedEmail)) {
      res.status(400).json({
        error: 'Please use a recognized college email address (e.g. .edu, .ac.in, or university domain).',
      });
      return;
    }

    if (store.users.some((u) => u.collegeEmail.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this college email already exists.' });
      return;
    }

    const safeAvatar =
      typeof avatarUrl === 'string' && isSafeImageUrl(avatarUrl) ? avatarUrl : undefined;

    const verificationCode = String(crypto.randomInt(100000, 999999));
    const newUser: StoredUser = {
      id: `stu_${crypto.randomUUID()}`,
      fullName: fullName.trim().slice(0, 80),
      collegeEmail: normalizedEmail,
      studentId: studentId.trim().slice(0, 32),
      department: typeof department === 'string' && department.trim() ? department.trim().slice(0, 60) : 'Undergraduate',
      graduationYear:
        typeof graduationYear === 'string' && graduationYear.trim()
          ? graduationYear.trim().slice(0, 10)
          : '2027',
      avatarUrl: safeAvatar,
      passwordHash: hashPassword(password),
      emailVerified: false,
      verificationCode,
      verificationStatus: 'Pending Verification',
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    const token = createSessionToken();
    store.sessions.set(token, {
      token,
      role: 'student',
      userId: newUser.id,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    res.status(201).json({ token, user: store.toPrivateProfile(newUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { collegeEmail, password } = req.body ?? {};
    if (typeof collegeEmail !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'College email and password are required.' });
      return;
    }
    const normalizedEmail = collegeEmail.trim().toLowerCase();
    const user = store.users.find((u) => u.collegeEmail.toLowerCase() === normalizedEmail);
    if (!user) {
      res.status(401).json({ error: 'Invalid college email or password.' });
      return;
    }
    if (user.isDemo && !user.passwordHash) {
      res.status(400).json({
        error: 'This is a seeded DEMO DATA profile. Please use the Demo Quick Sign-In button.',
      });
      return;
    }
    if (!user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid college email or password.' });
      return;
    }

    const token = createSessionToken();
    store.sessions.set(token, {
      token,
      role: 'student',
      userId: user.id,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    res.json({ token, user: store.toPrivateProfile(user) });
  });

  app.post('/api/auth/verify-email', requireStudentAuth, (req: AuthRequest, res) => {
    const { code } = req.body ?? {};
    const user = req.currentUser!;
    if (user.emailVerified && user.verificationStatus === 'Verified') {
      res.json({ user: store.toPrivateProfile(user) });
      return;
    }
    if (typeof code !== 'string' || code.trim() !== user.verificationCode) {
      res.status(400).json({ error: 'Invalid verification code.' });
      return;
    }
    user.emailVerified = true;
    user.verificationCode = undefined;
    if (user.verificationStatus === 'Pending Verification') {
      user.verificationStatus = 'Verified';
    }
    res.json({ user: store.toPrivateProfile(user) });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { collegeEmail } = req.body ?? {};
    if (typeof collegeEmail !== 'string') {
      res.status(400).json({ error: 'College email is required.' });
      return;
    }
    const user = store.users.find(
      (u) => u.collegeEmail.toLowerCase() === collegeEmail.trim().toLowerCase()
    );
    if (!user || user.isDemo) {
      // Do not leak user existence; return neutral preview message
      res.json({
        message: 'If a registered student account exists for this email, a password reset code has been generated.',
      });
      return;
    }
    const resetCode = String(crypto.randomInt(100000, 999999));
    user.resetCode = resetCode;
    res.json({
      message: 'Password reset code generated (preview delivery below).',
      previewResetCode: resetCode,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const { collegeEmail, code, newPassword } = req.body ?? {};
    if (
      typeof collegeEmail !== 'string' ||
      typeof code !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.length < 8
    ) {
      res.status(400).json({ error: 'Valid email, reset code, and new password (8+ chars) are required.' });
      return;
    }
    const user = store.users.find(
      (u) => u.collegeEmail.toLowerCase() === collegeEmail.trim().toLowerCase()
    );
    if (!user || !user.resetCode || user.resetCode !== code.trim()) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    user.resetCode = undefined;
    res.json({ message: 'Password updated successfully. You may now sign in.' });
  });

  app.get('/api/auth/me', requireStudentAuth, (req: AuthRequest, res) => {
    res.json({ user: store.toPrivateProfile(req.currentUser!) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = getBearerToken(req);
    if (token) store.sessions.delete(token);
    res.json({ ok: true });
  });

  // PUBLIC / STUDENT ITEMS ROUTES
  app.get('/api/items', (req, res) => {
    store.refreshOverdueStatuses();
    const { category, q, condition, available } = req.query;
    let items = [...store.items];

    if (typeof category === 'string' && category !== 'All') {
      if (!ALLOWED_CATEGORIES.includes(category as ItemCategory)) {
        res.status(400).json({ error: 'Unsupported category filter.' });
        return;
      }
      items = items.filter((item) => item.category === category);
    }

    if (typeof condition === 'string' && condition !== 'All') {
      items = items.filter((item) => item.condition === condition);
    }

    if (available === 'true') {
      items = items.filter((item) => item.isAvailable);
    } else if (available === 'false') {
      items = items.filter((item) => !item.isAvailable);
    }

    if (typeof q === 'string' && q.trim()) {
      const term = q.trim().toLowerCase();
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(term) ||
          item.brand.toLowerCase().includes(term) ||
          item.model.toLowerCase().includes(term) ||
          item.description.toLowerCase().includes(term) ||
          item.category.toLowerCase().includes(term)
      );
    }

    res.json({ items, maxActiveBorrowLimit: store.maxActiveBorrowLimit });
  });

  app.get('/api/items/:id', (req, res) => {
    const item = store.items.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }
    const owner = store.users.find((u) => u.id === item.ownerId);
    const ownerProfile = owner ? store.toPublicProfile(owner) : null;
    const ownerLendingCount = store.transactions.filter(
      (t) => t.ownerId === item.ownerId && t.status === 'Returned'
    ).length;

    const activeBookings = store.transactions
      .filter(
        (t) =>
          t.itemId === item.id &&
          ['Active', 'Return Pending Confirmation', 'Overdue', 'Disputed'].includes(t.status)
      )
      .map((t) => ({
        startDate: t.startDate,
        expectedReturnDate: t.expectedReturnDate,
        status: t.status,
      }));

    res.json({ item, ownerProfile, ownerLendingCount, activeBookings });
  });

  // PUBLIC PROFILE INSPECTOR (strictly strips Student ID & Email)
  app.get('/api/students/:id/public', requireStudentAuth, (req: AuthRequest, res) => {
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    const completedHistory = store.transactions
      .filter(
        (t) =>
          t.borrowerId === target.id &&
          ['Returned', 'Active', 'Return Pending Confirmation', 'Overdue', 'Disputed'].includes(t.status)
      )
      .slice(0, 10)
      .map((t) => ({
        id: t.id,
        itemName: t.itemName,
        itemCategory: t.itemCategory,
        startDate: t.startDate,
        expectedReturnDate: t.expectedReturnDate,
        actualReturnDate: t.actualReturnDate,
        status: t.status,
        isDemo: t.isDemo,
      }));

    res.json({
      profile: store.toPublicProfile(target),
      recentHistory: completedHistory,
    });
  });

  // SMART AI ITEM RECOGNITION & FAIR PRICE ESTIMATION (Gemini Vision)
  app.post('/api/ai/recognize-item', requireStudentAuth, async (req: AuthRequest, res) => {
    const user = req.currentUser!;
    if (user.verificationStatus !== 'Verified') {
      res.status(403).json({ error: 'Only verified students can list items with AI recognition.' });
      return;
    }

    const { imageBase64, condition, ageHint } = req.body ?? {};
    if (typeof imageBase64 !== 'string' || !imageBase64.startsWith('data:image/')) {
      res.status(400).json({ error: 'Please upload a valid item photograph (PNG, JPG, or WEBP).' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
      res.status(503).json({
        error:
          'AI recognition service is not configured (GEMINI_API_KEY missing in server environment). Please enter item details manually below.',
        aiUnavailable: true,
      });
      return;
    }

    const match = imageBase64.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
    if (!match) {
      res.status(400).json({ error: 'Unsupported image format. Please use PNG, JPG, or WEBP.' });
      return;
    }

    const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const rawBase64 = match[2];
    const selectedCondition: ItemCondition = ITEM_CONDITIONS.includes(condition)
      ? condition
      : 'Good';

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `Analyze this photograph for a college campus peer-to-peer borrowing platform called BorrowBuddy.
Allowed categories ONLY: "Charger", "Umbrella", "Notes", "Lab Coat", "Calculator".
User-indicated condition: "${selectedCondition}".
User-indicated item age: "${typeof ageHint === 'string' && ageHint.trim() ? ageHint.trim() : 'Not specified'}".

Instructions:
1. Identify whether the item belongs to one of the 5 allowed categories ("Charger", "Umbrella", "Notes", "Lab Coat", "Calculator"). If it clearly belongs to none of these 5, set isSupportedCategory to false and explain why.
2. Identify the specific product name, brand, and model if visible or reliably recognizable. If unbranded or unclear, write "Unbranded" or "Unknown".
3. Suggest a concise, helpful 1-2 sentence campus listing description.
4. Estimate a FAIR current replacement market value in Indian Rupees (INR) considering current Indian market pricing, the item's condition ("${selectedCondition}"), and age. Do NOT simply quote original retail MSRP for used goods.
5. CRITICAL FAIRNESS RULE: For handwritten "Notes", generic unbranded "Lab Coat", or any item without reliable comparable pricing data, set hasReliablePrice to false, estimatedValueInr to 0, and statusLabel to "Price Not Available" rather than inventing a price!
6. Set confidenceLevel to "High", "Medium", "Low", or "Unavailable", and statusLabel to "AI Estimated", "Low Confidence", or "Price Not Available".`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType, data: rawBase64 } },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isSupportedCategory: { type: Type.BOOLEAN },
              unsupportedReason: { type: Type.STRING },
              category: { type: Type.STRING },
              detectedProduct: { type: Type.STRING },
              brand: { type: Type.STRING },
              model: { type: Type.STRING },
              suggestedDescription: { type: Type.STRING },
              hasReliablePrice: { type: Type.BOOLEAN },
              estimatedValueInr: { type: Type.INTEGER },
              priceSource: { type: Type.STRING },
              confidenceLevel: { type: Type.STRING },
              statusLabel: { type: Type.STRING },
              reasoning: { type: Type.STRING },
            },
            required: [
              'isSupportedCategory',
              'category',
              'detectedProduct',
              'brand',
              'model',
              'suggestedDescription',
              'hasReliablePrice',
              'estimatedValueInr',
              'priceSource',
              'confidenceLevel',
              'statusLabel',
              'reasoning',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const validCategory = ALLOWED_CATEGORIES.includes(parsed.category)
        ? (parsed.category as ItemCategory)
        : null;

      const todayStr = new Date().toISOString().slice(0, 10);
      const hasPrice = Boolean(parsed.hasReliablePrice) && Number(parsed.estimatedValueInr) > 0;

      const estimate: PriceEstimateInfo = {
        detectedProduct: String(parsed.detectedProduct || 'Unidentified Item'),
        brand: String(parsed.brand || 'Unknown'),
        model: String(parsed.model || 'Standard'),
        estimatedValueInr: hasPrice ? Math.round(Number(parsed.estimatedValueInr)) : null,
        priceSource: String(
          parsed.priceSource ||
            (hasPrice ? 'Gemini Vision Market Comparison (INR)' : 'No Reliable Market Benchmark')
        ),
        lastPriceCheckDate: todayStr,
        confidenceLevel: ['High', 'Medium', 'Low', 'Unavailable'].includes(parsed.confidenceLevel)
          ? parsed.confidenceLevel
          : hasPrice
            ? 'Medium'
            : 'Unavailable',
        statusLabel: !hasPrice
          ? 'Price Not Available'
          : parsed.statusLabel === 'Low Confidence'
            ? 'Low Confidence'
            : 'AI Estimated',
        reasoning: String(parsed.reasoning || ''),
      };

      res.json({
        isSupportedCategory: Boolean(parsed.isSupportedCategory && validCategory),
        unsupportedReason: parsed.unsupportedReason || '',
        category: validCategory,
        suggestedTitle: estimate.detectedProduct,
        brand: estimate.brand,
        model: estimate.model,
        suggestedDescription: String(parsed.suggestedDescription || ''),
        priceEstimate: estimate,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI recognition request failed.';
      console.error('Gemini AI recognition error:', err);
      res.status(502).json({
        error: `AI item recognition could not complete (${message}). You can still enter item details manually.`,
        aiUnavailable: true,
      });
    }
  });

  // CREATE ITEM
  app.post('/api/items', requireStudentAuth, (req: AuthRequest, res) => {
    const user = req.currentUser!;
    if (user.verificationStatus !== 'Verified') {
      res.status(403).json({
        error: 'Your college account must be verified before listing items.',
      });
      return;
    }

    const {
      title,
      category,
      brand,
      model,
      description,
      condition,
      isAvailable,
      preferredDuration,
      additionalInstructions,
      imageUrl,
      optionalInvoiceName,
      priceEstimate,
    } = req.body ?? {};

    if (
      typeof title !== 'string' ||
      title.trim().length < 2 ||
      !ALLOWED_CATEGORIES.includes(category) ||
      !ITEM_CONDITIONS.includes(condition) ||
      typeof description !== 'string' ||
      description.trim().length < 5
    ) {
      res.status(400).json({
        error: 'Valid item name, one of the 5 allowed categories, condition, and description are required.',
      });
      return;
    }

    const fallbackImageMap: Record<ItemCategory, string> = {
      Charger: '/src/assets/images/cat_charger_1795812488790.jpg',
      Umbrella: '/src/assets/images/cat_umbrella_1795812489289.jpg',
      Notes: '/src/assets/images/cat_notes_1795812489880.jpg',
      'Lab Coat': '/src/assets/images/cat_lab_coat_1795812490383.jpg',
      Calculator: '/src/assets/images/cat_calculator_1795812490318.jpg',
    };

    const resolvedImage =
      typeof imageUrl === 'string' && isSafeImageUrl(imageUrl)
        ? imageUrl
        : fallbackImageMap[category as ItemCategory];

    const todayStr = new Date().toISOString().slice(0, 10);
    const estVal =
      priceEstimate && typeof priceEstimate.estimatedValueInr === 'number' && priceEstimate.estimatedValueInr > 0
        ? Math.round(priceEstimate.estimatedValueInr)
        : null;

    const cleanEstimate: PriceEstimateInfo = {
      detectedProduct: String(priceEstimate?.detectedProduct || title.trim()),
      brand: String(brand || priceEstimate?.brand || 'Unbranded').trim(),
      model: String(model || priceEstimate?.model || 'Standard').trim(),
      estimatedValueInr: estVal,
      priceSource: String(
        priceEstimate?.priceSource || (estVal ? 'Owner Confirmed Estimate' : 'No Estimate Provided')
      ),
      lastPriceCheckDate: String(priceEstimate?.lastPriceCheckDate || todayStr),
      confidenceLevel: priceEstimate?.confidenceLevel || (estVal ? 'Medium' : 'Unavailable'),
      statusLabel: estVal
        ? priceEstimate?.statusLabel === 'AI Estimated' || priceEstimate?.statusLabel === 'Low Confidence'
          ? priceEstimate.statusLabel
          : 'Manually Entered'
        : 'Price Not Available',
      reasoning: priceEstimate?.reasoning ? String(priceEstimate.reasoning) : undefined,
    };

    const nowIso = new Date().toISOString();
    const newItem: CampusItem = {
      id: `item_${crypto.randomUUID()}`,
      ownerId: user.id,
      ownerName: user.fullName,
      ownerVerified: user.verificationStatus === 'Verified',
      title: title.trim().slice(0, 100),
      category: category as ItemCategory,
      brand: String(brand || '').trim().slice(0, 60),
      model: String(model || '').trim().slice(0, 60),
      description: description.trim().slice(0, 600),
      condition: condition as ItemCondition,
      isAvailable: typeof isAvailable === 'boolean' ? isAvailable : true,
      preferredDuration: String(preferredDuration || '1-3 days').trim().slice(0, 60),
      additionalInstructions: String(additionalInstructions || '').trim().slice(0, 300),
      imageUrl: resolvedImage,
      optionalInvoiceName:
        typeof optionalInvoiceName === 'string' && optionalInvoiceName.trim()
          ? optionalInvoiceName.trim().slice(0, 120)
          : undefined,
      priceEstimate: cleanEstimate,
      isDemo: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.items.unshift(newItem);
    store.notifications.unshift({
      id: `notif_${crypto.randomUUID()}`,
      userId: user.id,
      type: 'item_listed',
      title: 'Item listed successfully',
      message: `${newItem.title} is now listed under ${newItem.category}.`,
      read: false,
      relatedItemId: newItem.id,
      createdAt: nowIso,
    });

    res.status(201).json({ item: newItem });
  });

  // UPDATE / TOGGLE ITEM
  app.patch('/api/items/:id', requireStudentAuth, (req: AuthRequest, res) => {
    const item = store.items.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }
    if (item.ownerId !== req.currentUser!.id) {
      res.status(403).json({ error: 'Only the item owner can edit this listing.' });
      return;
    }
    const {
      title,
      category,
      brand,
      model,
      description,
      condition,
      isAvailable,
      preferredDuration,
      additionalInstructions,
      priceEstimate,
    } = req.body ?? {};

    if (typeof title === 'string' && title.trim().length >= 2) item.title = title.trim().slice(0, 100);
    if (ALLOWED_CATEGORIES.includes(category)) item.category = category;
    if (typeof brand === 'string') item.brand = brand.trim().slice(0, 60);
    if (typeof model === 'string') item.model = model.trim().slice(0, 60);
    if (typeof description === 'string' && description.trim().length >= 5) {
      item.description = description.trim().slice(0, 600);
    }
    if (ITEM_CONDITIONS.includes(condition)) item.condition = condition;
    if (typeof isAvailable === 'boolean') item.isAvailable = isAvailable;
    if (typeof preferredDuration === 'string') item.preferredDuration = preferredDuration.trim().slice(0, 60);
    if (typeof additionalInstructions === 'string') {
      item.additionalInstructions = additionalInstructions.trim().slice(0, 300);
    }
    if (priceEstimate && typeof priceEstimate === 'object') {
      const val =
        typeof priceEstimate.estimatedValueInr === 'number' && priceEstimate.estimatedValueInr > 0
          ? Math.round(priceEstimate.estimatedValueInr)
          : null;
      item.priceEstimate = {
        ...item.priceEstimate,
        estimatedValueInr: val,
        statusLabel: val ? (priceEstimate.statusLabel || 'Manually Entered') : 'Price Not Available',
        lastPriceCheckDate: new Date().toISOString().slice(0, 10),
      };
    }
    item.updatedAt = new Date().toISOString();
    res.json({ item });
  });

  // DELETE ITEM
  app.delete('/api/items/:id', requireStudentAuth, (req: AuthRequest, res) => {
    const idx = store.items.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }
    const item = store.items[idx];
    if (item.ownerId !== req.currentUser!.id) {
      res.status(403).json({ error: 'Only the item owner can remove this listing.' });
      return;
    }
    const hasActiveTx = store.transactions.some(
      (t) =>
        t.itemId === item.id &&
        ['Active', 'Return Pending Confirmation', 'Overdue', 'Disputed'].includes(t.status)
    );
    if (hasActiveTx) {
      res.status(409).json({
        error: 'Cannot remove an item while a borrowing transaction is still active or pending return.',
      });
      return;
    }
    store.items.splice(idx, 1);
    res.json({ ok: true });
  });

  // STUDENT DASHBOARD AGGREGATE
  app.get('/api/dashboard', requireStudentAuth, (req: AuthRequest, res) => {
    store.refreshOverdueStatuses();
    const user = req.currentUser!;
    const myItems = store.items.filter((i) => i.ownerId === user.id);
    const myBorrowings = store.transactions.filter((t) => t.borrowerId === user.id);
    const incomingRequests = store.transactions.filter(
      (t) => t.ownerId === user.id && t.status === 'Requested'
    );
    const myLendings = store.transactions.filter(
      (t) => t.ownerId === user.id && t.status !== 'Requested'
    );
    const notifications = store.notifications.filter((n) => n.userId === user.id);
    const disputes = store.disputes.filter(
      (d) => d.reporterId === user.id || d.respondentId === user.id
    );
    const messages = store.messages.filter(
      (m) => m.senderId === user.id || m.recipientId === user.id
    );

    res.json({
      user: store.toPrivateProfile(user),
      myItems,
      myBorrowings,
      incomingRequests,
      myLendings,
      notifications,
      disputes,
      messages,
      maxActiveBorrowLimit: store.maxActiveBorrowLimit,
      activeBorrowCount: store.getActiveBorrowCount(user.id),
    });
  });

  // CREATE BORROW REQUEST
  app.post('/api/borrow-requests', requireStudentAuth, (req: AuthRequest, res) => {
    const borrower = req.currentUser!;
    if (borrower.verificationStatus !== 'Verified') {
      res.status(403).json({
        error: 'Only verified college students can send borrowing requests.',
      });
      return;
    }

    const activeCount = store.getActiveBorrowCount(borrower.id);
    if (activeCount >= store.maxActiveBorrowLimit) {
      res.status(403).json({
        error: `Smart Borrowing Limit reached: You currently have ${activeCount} active borrowed items (limit ${store.maxActiveBorrowLimit}). Please return an item and have the owner confirm it before borrowing again.`,
      });
      return;
    }

    const {
      itemId,
      startDate,
      expectedReturnDate,
      purpose,
      optionalMessage,
      agreedReplacementValueInr,
      replacementPolicyAccepted,
      borrowerConfirmed,
    } = req.body ?? {};

    const item = store.items.find((i) => i.id === itemId);
    if (!item) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }
    if (!item.isAvailable) {
      res.status(409).json({ error: 'This item is currently marked unavailable and cannot receive requests.' });
      return;
    }
    if (item.ownerId === borrower.id) {
      res.status(400).json({ error: 'You cannot borrow your own listed item.' });
      return;
    }
    if (
      typeof startDate !== 'string' ||
      typeof expectedReturnDate !== 'string' ||
      !startDate ||
      !expectedReturnDate ||
      expectedReturnDate < startDate
    ) {
      res.status(400).json({ error: 'Valid start date and expected return date are required.' });
      return;
    }
    if (typeof purpose !== 'string' || purpose.trim().length < 4) {
      res.status(400).json({ error: 'Please state the purpose of borrowing.' });
      return;
    }
    if (!replacementPolicyAccepted || !borrowerConfirmed) {
      res.status(400).json({
        error: 'Please acknowledge the item condition and BorrowBuddy protection agreement.',
      });
      return;
    }

    if (store.hasOverlappingBooking(item.id, startDate, expectedReturnDate)) {
      res.status(409).json({
        error: 'This item already has an active or confirmed booking overlapping those dates. Please pick different dates.',
      });
      return;
    }

    // Prevent arbitrary under-valuing or over-inflating if an AI estimate exists
    const aiVal = item.priceEstimate.estimatedValueInr;
    let agreedVal: number | null =
      typeof agreedReplacementValueInr === 'number' && agreedReplacementValueInr > 0
        ? Math.round(agreedReplacementValueInr)
        : aiVal;

    if (aiVal && agreedVal !== null) {
      const minFair = Math.round(aiVal * 0.6);
      const maxFair = Math.round(aiVal * 1.4);
      if (agreedVal < minFair || agreedVal > maxFair) {
        res.status(400).json({
          error: `Proposed replacement value (₹${agreedVal}) should stay within a fair range (₹${minFair}–₹${maxFair}) relative to the item benchmark (₹${aiVal}).`,
        });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const tx: BorrowTransaction = {
      id: `tx_${crypto.randomUUID()}`,
      itemId: item.id,
      itemName: item.title,
      itemCategory: item.category,
      itemImageUrl: item.imageUrl,
      ownerId: item.ownerId,
      ownerName: item.ownerName,
      borrowerId: borrower.id,
      borrowerName: borrower.fullName,
      startDate,
      expectedReturnDate,
      purpose: purpose.trim().slice(0, 240),
      optionalMessage:
        typeof optionalMessage === 'string' && optionalMessage.trim()
          ? optionalMessage.trim().slice(0, 300)
          : undefined,
      status: 'Requested',
      agreement: {
        itemId: item.id,
        itemName: item.title,
        itemImageUrl: item.imageUrl,
        conditionBeforeBorrowing: item.condition,
        brand: item.brand,
        model: item.model,
        estimatedReplacementValueInr: aiVal,
        agreedReplacementValueInr: agreedVal,
        startDate,
        expectedReturnDate,
        purpose: purpose.trim().slice(0, 240),
        additionalInstructions: item.additionalInstructions,
        replacementPolicyAccepted: true,
        borrowerConfirmed: true,
        borrowerConfirmedAt: nowIso,
        ownerConfirmed: false,
      },
      isDemo: false,
      createdAt: nowIso,
    };

    store.transactions.unshift(tx);
    store.notifications.unshift({
      id: `notif_${crypto.randomUUID()}`,
      userId: item.ownerId,
      type: 'request_received',
      title: 'New borrow request received',
      message: `${borrower.fullName} requested ${item.title} (${startDate} to ${expectedReturnDate}).`,
      read: false,
      relatedItemId: item.id,
      createdAt: nowIso,
    });

    res.status(201).json({ transaction: tx });
  });

  // OWNER ACCEPT / REJECT REQUEST
  app.post('/api/borrow-requests/:id/respond', requireStudentAuth, (req: AuthRequest, res) => {
    const owner = req.currentUser!;
    const tx = store.transactions.find((t) => t.id === req.params.id);
    if (!tx) {
      res.status(404).json({ error: 'Borrow request not found.' });
      return;
    }
    if (tx.ownerId !== owner.id) {
      res.status(403).json({ error: 'Only the item owner can respond to this request.' });
      return;
    }
    if (tx.status !== 'Requested') {
      res.status(409).json({ error: 'This request has already been processed.' });
      return;
    }

    const { decision, ownerConfirmedAgreement } = req.body ?? {};
    const nowIso = new Date().toISOString();

    if (decision === 'reject') {
      tx.status = 'Rejected';
      store.notifications.unshift({
        id: `notif_${crypto.randomUUID()}`,
        userId: tx.borrowerId,
        type: 'request_rejected',
        title: 'Borrow request declined',
        message: `${owner.fullName} declined your request for ${tx.itemName}.`,
        read: false,
        relatedItemId: tx.itemId,
        createdAt: nowIso,
      });
      res.json({ transaction: tx });
      return;
    }

    if (decision !== 'accept') {
      res.status(400).json({ error: 'Decision must be "accept" or "reject".' });
      return;
    }

    if (!ownerConfirmedAgreement) {
      res.status(400).json({
        error: 'Please review and confirm the pre-borrow condition & protection agreement before accepting.',
      });
      return;
    }

    const activeCount = store.getActiveBorrowCount(tx.borrowerId);
    if (activeCount >= store.maxActiveBorrowLimit) {
      res.status(409).json({
        error: `Borrower currently has ${activeCount} active items and has reached the borrowing limit (${store.maxActiveBorrowLimit}).`,
      });
      return;
    }

    if (store.hasOverlappingBooking(tx.itemId, tx.startDate, tx.expectedReturnDate, tx.id)) {
      res.status(409).json({
        error: 'Another confirmed booking overlaps these dates. Cannot accept overlapping requests.',
      });
      return;
    }

    tx.status = 'Active';
    tx.agreement.ownerConfirmed = true;
    tx.agreement.ownerConfirmedAt = nowIso;

    store.notifications.unshift({
      id: `notif_${crypto.randomUUID()}`,
      userId: tx.borrowerId,
      type: 'request_accepted',
      title: 'Borrow request accepted',
      message: `${owner.fullName} accepted your request for ${tx.itemName}. Agreement is now active.`,
      read: false,
      relatedItemId: tx.itemId,
      createdAt: nowIso,
    });

    res.json({ transaction: tx });
  });

  // BORROWER MARKS AS RETURNED (STEP 1)
  app.post('/api/transactions/:id/mark-returned', requireStudentAuth, (req: AuthRequest, res) => {
    const borrower = req.currentUser!;
    const tx = store.transactions.find((t) => t.id === req.params.id);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    if (tx.borrowerId !== borrower.id) {
      res.status(403).json({ error: 'Only the borrower can mark this item as returned.' });
      return;
    }
    if (!['Active', 'Overdue'].includes(tx.status)) {
      res.status(409).json({ error: 'Item is not currently active or overdue.' });
      return;
    }

    const nowIso = new Date().toISOString();
    tx.status = 'Return Pending Confirmation';
    tx.borrowerMarkedReturnedAt = nowIso;

    store.notifications.unshift({
      id: `notif_${crypto.randomUUID()}`,
      userId: tx.ownerId,
      type: 'return_pending',
      title: 'Return awaiting your confirmation',
      message: `${borrower.fullName} marked ${tx.itemName} as returned. Please inspect the item and click Confirm Return.`,
      read: false,
      relatedItemId: tx.itemId,
      createdAt: nowIso,
    });

    res.json({ transaction: tx });
  });

  // OWNER CONFIRMS RETURN (STEP 2)
  app.post('/api/transactions/:id/confirm-return', requireStudentAuth, (req: AuthRequest, res) => {
    const owner = req.currentUser!;
    const tx = store.transactions.find((t) => t.id === req.params.id);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    if (tx.ownerId !== owner.id) {
      res.status(403).json({ error: 'Only the item owner can confirm the return.' });
      return;
    }
    if (!['Return Pending Confirmation', 'Active', 'Overdue'].includes(tx.status)) {
      res.status(409).json({ error: 'This transaction cannot be confirmed as returned in its current state.' });
      return;
    }

    const { rating, feedback } = req.body ?? {};
    const nowIso = new Date().toISOString();
    const todayStr = nowIso.slice(0, 10);

    tx.status = 'Returned';
    tx.actualReturnDate = todayStr;
    tx.ownerConfirmedReturnAt = nowIso;
    if (typeof rating === 'number' && rating >= 1 && rating <= 5) {
      tx.ownerRatingForBorrower = Math.round(rating);
    }
    if (typeof feedback === 'string' && feedback.trim()) {
      tx.ownerFeedbackForBorrower = feedback.trim().slice(0, 300);
    }

    store.notifications.unshift({
      id: `notif_${crypto.randomUUID()}`,
      userId: tx.borrowerId,
      type: 'return_confirmed',
      title: 'Return confirmed by owner',
      message: `${owner.fullName} confirmed the return of ${tx.itemName}. Your trust profile has been updated.`,
      read: false,
      relatedItemId: tx.itemId,
      createdAt: nowIso,
    });

    res.json({ transaction: tx });
  });

  // DISPUTES & REPORTS
  app.post('/api/disputes', requireStudentAuth, (req: AuthRequest, res) => {
    const reporter = req.currentUser!;
    const { transactionId, reason, description, evidence } = req.body ?? {};
    const tx = store.transactions.find((t) => t.id === transactionId);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    if (tx.ownerId !== reporter.id && tx.borrowerId !== reporter.id) {
      res.status(403).json({ error: 'Only participants in this transaction may submit a report.' });
      return;
    }
    if (!DISPUTE_REASONS.includes(reason as DisputeReason)) {
      res.status(400).json({ error: 'Please select a valid report category.' });
      return;
    }
    if (typeof description !== 'string' || description.trim().length < 10) {
      res.status(400).json({ error: 'Please provide a clear description (at least 10 characters).' });
      return;
    }

    const isOwnerReporting = tx.ownerId === reporter.id;
    const respondentId = isOwnerReporting ? tx.borrowerId : tx.ownerId;
    const respondentName = isOwnerReporting ? tx.borrowerName : tx.ownerName;
    const nowIso = new Date().toISOString();

    const dispute: DisputeRecord = {
      id: `disp_${crypto.randomUUID()}`,
      transactionId: tx.id,
      itemId: tx.itemId,
      itemName: tx.itemName,
      reporterId: reporter.id,
      reporterName: reporter.fullName,
      respondentId,
      respondentName,
      reason: reason as DisputeReason,
      description: description.trim().slice(0, 600),
      reporterEvidence:
        typeof evidence === 'string' && evidence.trim() ? evidence.trim().slice(0, 400) : undefined,
      status: 'Unresolved',
      isDemo: false,
      createdAt: nowIso,
    };

    store.disputes.unshift(dispute);
    store.notifications.unshift({
      id: `notif_${crypto.randomUUID()}`,
      userId: respondentId,
      type: 'report_submitted',
      title: 'Issue reported on transaction',
      message: `${reporter.fullName} submitted a "${reason}" report for ${tx.itemName}. You can submit your explanation and evidence in Disputes.`,
      read: false,
      relatedItemId: tx.itemId,
      createdAt: nowIso,
    });

    res.status(201).json({ dispute });
  });

  app.post('/api/disputes/:id/respond', requireStudentAuth, (req: AuthRequest, res) => {
    const user = req.currentUser!;
    const dispute = store.disputes.find((d) => d.id === req.params.id);
    if (!dispute) {
      res.status(404).json({ error: 'Dispute record not found.' });
      return;
    }
    if (dispute.respondentId !== user.id && dispute.reporterId !== user.id) {
      res.status(403).json({ error: 'Unauthorized to respond to this dispute.' });
      return;
    }
    const { explanation, evidence } = req.body ?? {};
    if (typeof explanation !== 'string' || explanation.trim().length < 5) {
      res.status(400).json({ error: 'Please enter a valid explanation.' });
      return;
    }
    if (dispute.respondentId === user.id) {
      dispute.respondentExplanation = explanation.trim().slice(0, 600);
      if (typeof evidence === 'string' && evidence.trim()) {
        dispute.respondentEvidence = evidence.trim().slice(0, 400);
      }
      if (dispute.status === 'Unresolved') dispute.status = 'Under Review';
    } else {
      dispute.reporterEvidence = `${dispute.reporterEvidence ? `${dispute.reporterEvidence} | ` : ''}${explanation.trim()}`.slice(0, 400);
    }
    res.json({ dispute });
  });

  app.post('/api/disputes/:id/escalate', requireStudentAuth, (req: AuthRequest, res) => {
    const user = req.currentUser!;
    const dispute = store.disputes.find((d) => d.id === req.params.id);
    if (!dispute) {
      res.status(404).json({ error: 'Dispute record not found.' });
      return;
    }
    if (dispute.reporterId !== user.id && dispute.respondentId !== user.id) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }
    dispute.status = 'Referred to College Grievance Authority';
    dispute.resolutionSummary =
      'Escalated by participant for review by the designated College Student Grievance Redressal Authority.';
    dispute.resolvedAt = new Date().toISOString();
    res.json({ dispute });
  });

  // IN-APP MESSAGING
  app.post('/api/messages', requireStudentAuth, (req: AuthRequest, res) => {
    const sender = req.currentUser!;
    const { itemId, recipientId, body } = req.body ?? {};
    const item = store.items.find((i) => i.id === itemId);
    const recipient = store.users.find((u) => u.id === recipientId);
    if (!item || !recipient) {
      res.status(404).json({ error: 'Item or recipient not found.' });
      return;
    }
    if (recipient.id === sender.id) {
      res.status(400).json({ error: 'Cannot message yourself.' });
      return;
    }
    if (typeof body !== 'string' || !body.trim()) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    const pair = [sender.id, recipient.id].sort().join(':');
    const msg = {
      id: `msg_${crypto.randomUUID()}`,
      threadKey: `${item.id}:${pair}`,
      itemId: item.id,
      itemName: item.title,
      senderId: sender.id,
      senderName: sender.fullName,
      recipientId: recipient.id,
      recipientName: recipient.fullName,
      body: body.trim().slice(0, 800),
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
    store.messages.push(msg);
    res.status(201).json({ message: msg });
  });

  // NOTIFICATIONS READ
  app.post('/api/notifications/mark-read', requireStudentAuth, (req: AuthRequest, res) => {
    const user = req.currentUser!;
    const { notificationId } = req.body ?? {};
    for (const n of store.notifications) {
      if (n.userId === user.id && (!notificationId || n.id === notificationId)) {
        n.read = true;
      }
    }
    res.json({ ok: true });
  });

  // ADMIN AUTH & DASHBOARD ROUTES
  app.get('/api/admin/auth-status', (_req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    res.json({
      requiresClaim: !envConfigured && !store.claimedAdminHash,
      envConfigured,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.status(403).json({ error: 'Admin passcode is already managed via server environment.' });
      return;
    }
    if (store.claimedAdminHash) {
      res.status(409).json({ error: 'Admin passcode has already been claimed. Please sign in.' });
      return;
    }
    const { passcode } = req.body ?? {};
    if (typeof passcode !== 'string' || passcode.trim().length < 6) {
      res.status(400).json({ error: 'Please choose an admin passcode of at least 6 characters.' });
      return;
    }
    store.claimedAdminHash = hashPassword(passcode.trim());
    const token = createSessionToken();
    store.sessions.set(token, {
      token,
      role: 'admin',
      adminLabel: 'Campus Administrator',
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    store.addAuditLog('Claimed Admin Access', 'PlatformConfig', 'admin', 'First-run admin passcode claimed.', 'Campus Administrator');
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const { passcode } = req.body ?? {};
    if (typeof passcode !== 'string' || !passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
    } else if (store.claimedAdminHash) {
      if (!verifyPassword(passcode, store.claimedAdminHash)) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
    } else {
      res.status(403).json({ error: 'Admin passcode not yet initialized.' });
      return;
    }

    const token = createSessionToken();
    store.sessions.set(token, {
      token,
      role: 'admin',
      adminLabel: 'Campus Administrator',
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    res.json({ token });
  });

  app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
    store.refreshOverdueStatuses();
    res.json({
      stats: store.getPlatformStats(),
      students: store.users.map((u) => store.toPrivateProfile(u)),
      items: store.items,
      transactions: store.transactions,
      disputes: store.disputes,
      auditLogs: store.adminAuditLogs,
    });
  });

  app.patch('/api/admin/students/:id/status', requireAdminAuth, (req: AuthRequest, res) => {
    const student = store.users.find((u) => u.id === req.params.id);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const { verificationStatus } = req.body ?? {};
    if (!['Verified', 'Pending Verification', 'Restricted'].includes(verificationStatus)) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }
    student.verificationStatus = verificationStatus;
    if (verificationStatus === 'Verified') student.emailVerified = true;

    for (const item of store.items) {
      if (item.ownerId === student.id) {
        item.ownerVerified = verificationStatus === 'Verified';
      }
    }

    store.addAuditLog(
      `Updated Student Status -> ${verificationStatus}`,
      'Student',
      student.id,
      `Set ${student.fullName} verification status to ${verificationStatus}.`,
      req.session?.adminLabel || 'Campus Administrator'
    );
    res.json({ student: store.toPrivateProfile(student) });
  });

  app.delete('/api/admin/items/:id', requireAdminAuth, (req: AuthRequest, res) => {
    const idx = store.items.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }
    const removed = store.items.splice(idx, 1)[0];
    store.addAuditLog(
      'Removed Listing',
      'Item',
      removed.id,
      `Removed listing "${removed.title}" (${removed.category}) by ${removed.ownerName}.`,
      req.session?.adminLabel || 'Campus Administrator'
    );
    res.json({ ok: true });
  });

  app.post('/api/admin/disputes/:id/resolve', requireAdminAuth, (req: AuthRequest, res) => {
    const dispute = store.disputes.find((d) => d.id === req.params.id);
    if (!dispute) {
      res.status(404).json({ error: 'Dispute not found.' });
      return;
    }
    const { status, resolutionSummary, compensationOption } = req.body ?? {};
    if (!['Resolved', 'Referred to College Grievance Authority'].includes(status)) {
      res.status(400).json({ error: 'Invalid dispute resolution status.' });
      return;
    }
    if (typeof resolutionSummary !== 'string' || resolutionSummary.trim().length < 8) {
      res.status(400).json({ error: 'Please provide a clear resolution summary.' });
      return;
    }

    const nowIso = new Date().toISOString();
    dispute.status = status;
    dispute.resolutionSummary = resolutionSummary.trim().slice(0, 600);
    dispute.compensationOption = compensationOption || 'No Compensation Required';
    dispute.resolvedByAdmin = req.session?.adminLabel || 'Campus Administrator';
    dispute.resolvedAt = nowIso;

    store.notifications.unshift(
      {
        id: `notif_${crypto.randomUUID()}`,
        userId: dispute.reporterId,
        type: 'dispute_resolved',
        title: 'Dispute updated by Admin',
        message: `Your report for ${dispute.itemName} was marked "${status}": ${dispute.resolutionSummary}`,
        read: false,
        relatedItemId: dispute.itemId,
        createdAt: nowIso,
      },
      {
        id: `notif_${crypto.randomUUID()}`,
        userId: dispute.respondentId,
        type: 'dispute_resolved',
        title: 'Dispute updated by Admin',
        message: `Report for ${dispute.itemName} was marked "${status}": ${dispute.resolutionSummary}`,
        read: false,
        relatedItemId: dispute.itemId,
        createdAt: nowIso,
      }
    );

    store.addAuditLog(
      `Dispute ${status}`,
      'Dispute',
      dispute.id,
      `${dispute.itemName}: ${dispute.resolutionSummary}`,
      req.session?.adminLabel || 'Campus Administrator'
    );

    res.json({ dispute });
  });

  app.patch('/api/admin/config', requireAdminAuth, (req: AuthRequest, res) => {
    const { maxActiveBorrowLimit } = req.body ?? {};
    const parsed = Number(maxActiveBorrowLimit);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
      res.status(400).json({ error: 'Borrowing limit must be an integer between 1 and 10.' });
      return;
    }
    store.maxActiveBorrowLimit = parsed;
    store.addAuditLog(
      'Updated Borrowing Limit',
      'PlatformConfig',
      'maxActiveBorrowLimit',
      `Changed max active borrowed items limit to ${parsed}.`,
      req.session?.adminLabel || 'Campus Administrator'
    );
    res.json({ maxActiveBorrowLimit: store.maxActiveBorrowLimit });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BorrowBuddy server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
