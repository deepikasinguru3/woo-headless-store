import type { Address, BillingAddress } from "@/lib/woo/types";

const COUNTRIES: [string, string][] = [
  ["IN", "India"],
  ["US", "United States"],
  ["GB", "United Kingdom"],
  ["CA", "Canada"],
  ["AU", "Australia"],
  ["AE", "United Arab Emirates"],
  ["DE", "Germany"],
  ["FR", "France"],
  ["SG", "Singapore"],
];

/**
 * Address inputs named `${prefix}_${field}`. WooCommerce expects ISO country
 * codes and, for countries like the US, state codes (e.g. "CA").
 */
export function AddressFields({
  prefix,
  defaults,
  withEmail = false,
}: {
  prefix: "billing" | "shipping";
  defaults?: Partial<BillingAddress & Address>;
  withEmail?: boolean;
}) {
  const field = (name: keyof BillingAddress, label: string, opts: { required?: boolean; className?: string; type?: string; autoComplete?: string } = {}) => (
    <div className={opts.className}>
      <label htmlFor={`${prefix}_${name}`} className="label">
        {label}
        {opts.required && <span className="text-red-600"> *</span>}
      </label>
      <input
        id={`${prefix}_${name}`}
        name={`${prefix}_${name}`}
        type={opts.type ?? "text"}
        required={opts.required}
        autoComplete={opts.autoComplete ? `${prefix === "shipping" ? "shipping" : "billing"} ${opts.autoComplete}` : undefined}
        defaultValue={(defaults?.[name] as string) ?? ""}
        className="input"
      />
    </div>
  );

  return (
    <div className="grid grid-cols-2 gap-4">
      {field("first_name", "First name", { required: true, autoComplete: "given-name" })}
      {field("last_name", "Last name", { required: true, autoComplete: "family-name" })}
      {withEmail && field("email", "Email", { required: true, type: "email", className: "col-span-2", autoComplete: "email" })}
      {field("phone", "Phone", { type: "tel", className: "col-span-2", autoComplete: "tel" })}
      {field("company", "Company (optional)", { className: "col-span-2", autoComplete: "organization" })}
      {field("address_1", "Street address", { required: true, className: "col-span-2", autoComplete: "address-line1" })}
      {field("address_2", "Apartment, suite, etc. (optional)", { className: "col-span-2", autoComplete: "address-line2" })}
      {field("city", "City", { required: true, autoComplete: "address-level2" })}
      {field("state", "State code (e.g. KA)", { autoComplete: "address-level1" })}
      {field("postcode", "Postcode / ZIP", { required: true, autoComplete: "postal-code" })}
      <div>
        <label htmlFor={`${prefix}_country`} className="label">
          Country<span className="text-red-600"> *</span>
        </label>
        <select
          id={`${prefix}_country`}
          name={`${prefix}_country`}
          defaultValue={defaults?.country || "IN"}
          className="input"
          required
        >
          {COUNTRIES.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
          {defaults?.country && !COUNTRIES.some(([c]) => c === defaults.country) && (
            <option value={defaults.country}>{defaults.country}</option>
          )}
        </select>
      </div>
    </div>
  );
}
