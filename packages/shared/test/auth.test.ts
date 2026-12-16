import { describe, expect, it } from "vitest";

import {
  newPasswordFormSchema,
  signInFormSchema,
  signUpFormSchema,
  splitFullName,
} from "../src/schemas/auth";

const validSignUp = {
  fullName: "Juan Dela Cruz",
  email: "juan@email.com",
  mobile: "0917 123 4567",
  password: "maayong-buntag",
  confirmPassword: "maayong-buntag",
};

/** First message per field, which is what React Hook Form shows. */
const messages = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) => {
  const out: Record<string, string> = {};
  for (const i of r.error?.issues ?? []) out[String(i.path[0])] ??= i.message;
  return out;
};

describe("signUpFormSchema", () => {
  it("accepts a valid sign-up and normalizes the mobile number", () => {
    const out = signUpFormSchema.parse(validSignUp);
    expect(out.mobile).toBe("09171234567");
  });

  it("rejects a short password, a mismatch, a bad email and a bad mobile", () => {
    expect(messages(signUpFormSchema.safeParse({ ...validSignUp, password: "short", confirmPassword: "short" }))).toMatchObject({
      password: "validation.passwordShort",
    });
    expect(messages(signUpFormSchema.safeParse({ ...validSignUp, confirmPassword: "different-one" }))).toMatchObject({
      confirmPassword: "validation.passwordMismatch",
    });
    expect(messages(signUpFormSchema.safeParse({ ...validSignUp, email: "juan@", mobile: "12345" }))).toMatchObject({
      email: "validation.email",
      mobile: "validation.phone",
    });
  });
});

describe("signInFormSchema", () => {
  it("needs an email and a password", () => {
    expect(messages(signInFormSchema.safeParse({ email: "", password: "", rememberMe: true }))).toMatchObject({
      email: "validation.required",
      password: "validation.required",
    });
  });
});

describe("newPasswordFormSchema", () => {
  it("requires matching passwords", () => {
    expect(newPasswordFormSchema.safeParse({ password: "long-enough", confirmPassword: "long-enough" }).success).toBe(true);
    expect(newPasswordFormSchema.safeParse({ password: "long-enough", confirmPassword: "nope" }).success).toBe(false);
  });
});

describe("splitFullName", () => {
  it.each([
    ["Juan Dela Cruz", "Juan", "Dela Cruz"],
    ["Maria Clara de los Santos", "Maria Clara", "de los Santos"],
    ["Pedro Penduko", "Pedro", "Penduko"],
    ["Ana Marie San Juan", "Ana Marie", "San Juan"],
    ["Cher", "Cher", ""],
  ])("%s", (full, firstName, lastName) => {
    expect(splitFullName(full)).toEqual({ firstName, lastName });
  });
});
