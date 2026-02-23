import { describe, it, expect } from 'vitest';
import { detectForwardedEmail } from '../forwarded-email-detector.js';

describe('detectForwardedEmail', () => {
  describe('header-based detection', () => {
    it('should detect forwarding from Resent-From header', () => {
      const headers = { 'resent-from': 'Original Sender <original@example.com>' };
      const result = detectForwardedEmail(headers, null);
      expect(result.originalSender).toBe('original@example.com');
    });

    it('should detect forwarding from X-Forwarded-For header', () => {
      const headers = { 'x-forwarded-for': 'sender@example.com' };
      const result = detectForwardedEmail(headers, null);
      expect(result.originalSender).toBe('sender@example.com');
    });

    it('should detect original recipients from X-Forwarded-To header', () => {
      const headers = { 'x-forwarded-to': 'child1@example.com, child2@example.com' };
      const result = detectForwardedEmail(headers, null);
      expect(result.originalRecipients).toEqual(['child1@example.com', 'child2@example.com']);
    });

    it('should detect original recipients from X-Original-To header', () => {
      const headers = { 'x-original-to': 'original-recipient@example.com' };
      const result = detectForwardedEmail(headers, null);
      expect(result.originalRecipients).toEqual(['original-recipient@example.com']);
    });

    it('should prefer Resent-From over X-Forwarded-For for sender', () => {
      const headers = {
        'resent-from': 'Resent <resent@example.com>',
        'x-forwarded-for': 'forwarded@example.com',
      };
      const result = detectForwardedEmail(headers, null);
      expect(result.originalSender).toBe('resent@example.com');
    });

    it('should prefer X-Forwarded-To over X-Original-To for recipients', () => {
      const headers = {
        'x-forwarded-to': 'forwarded-to@example.com',
        'x-original-to': 'original-to@example.com',
      };
      const result = detectForwardedEmail(headers, null);
      expect(result.originalRecipients).toEqual(['forwarded-to@example.com']);
    });

    it('should combine sender and recipients from different headers', () => {
      const headers = {
        'resent-from': 'sender@example.com',
        'x-forwarded-to': 'recipient@example.com',
      };
      const result = detectForwardedEmail(headers, null);
      expect(result.originalSender).toBe('sender@example.com');
      expect(result.originalRecipients).toEqual(['recipient@example.com']);
    });
  });

  describe('body-based detection', () => {
    it('should detect Gmail-style forwarded message', () => {
      const body = `Some intro text

---------- Forwarded message ----------
From: Original Person <original@gmail.com>
Date: Mon, 1 Jan 2024
Subject: Test
To: child@example.com

Hello world`;
      const result = detectForwardedEmail({}, body);
      expect(result.originalSender).toBe('original@gmail.com');
      expect(result.originalRecipients).toEqual(['child@example.com']);
    });

    it('should detect Outlook-style forwarded message', () => {
      const body = `FYI see below

-----Original Message-----
From: outlook-sender@example.com
Sent: Monday, January 1, 2024
To: outlook-recipient@example.com
Subject: Important

Content here`;
      const result = detectForwardedEmail({}, body);
      expect(result.originalSender).toBe('outlook-sender@example.com');
      expect(result.originalRecipients).toEqual(['outlook-recipient@example.com']);
    });

    it('should detect Apple Mail-style forwarded message', () => {
      const body = `

Begin forwarded message:

From: apple-sender@example.com
Subject: Hey
Date: January 1, 2024
To: apple-recipient@example.com

Message body`;
      const result = detectForwardedEmail({}, body);
      expect(result.originalSender).toBe('apple-sender@example.com');
      expect(result.originalRecipients).toEqual(['apple-recipient@example.com']);
    });

    it('should extract sender even if To line is missing', () => {
      const body = `---------- Forwarded message ----------
From: sender-only@example.com
Date: Mon, 1 Jan 2024
Subject: Test

Hello`;
      const result = detectForwardedEmail({}, body);
      expect(result.originalSender).toBe('sender-only@example.com');
      expect(result.originalRecipients).toEqual([]);
    });

    it('should handle multiple recipients in To line', () => {
      const body = `---------- Forwarded message ----------
From: sender@example.com
To: alice@example.com, bob@example.com

Content`;
      const result = detectForwardedEmail({}, body);
      expect(result.originalRecipients).toEqual(['alice@example.com', 'bob@example.com']);
    });
  });

  describe('precedence and edge cases', () => {
    it('should prefer header-based detection over body-based', () => {
      const headers = { 'resent-from': 'header-sender@example.com' };
      const body = `---------- Forwarded message ----------
From: body-sender@example.com
To: body-recipient@example.com`;
      const result = detectForwardedEmail(headers, body);
      expect(result.originalSender).toBe('header-sender@example.com');
    });

    it('should return nulls when no forwarding is detected', () => {
      const headers = { subject: 'Regular email', from: 'normal@example.com' };
      const body = 'This is a normal email with no forwarding indicators.';
      const result = detectForwardedEmail(headers, body);
      expect(result.originalSender).toBeNull();
      expect(result.originalRecipients).toEqual([]);
    });

    it('should return nulls when headers are empty and body is null', () => {
      const result = detectForwardedEmail({}, null);
      expect(result.originalSender).toBeNull();
      expect(result.originalRecipients).toEqual([]);
    });

    it('should handle malformed forwarded block with no From line', () => {
      const body = `---------- Forwarded message ----------
Date: Mon, 1 Jan 2024
Subject: Test without From

Content`;
      const result = detectForwardedEmail({}, body);
      expect(result.originalSender).toBeNull();
      expect(result.originalRecipients).toEqual([]);
    });
  });
});
