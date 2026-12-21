import {GbnfJsonObjectSchema} from "../types.js";

/**
 * Resolve which object keys are required for an opted-in schema.
 * Returns `undefined` for the default path, where every declared property remains required.
 * An opted-in schema with an explicit `required` list returns that list, even when every declared key is required.
 */
export function resolveGbnfJsonObjectRequiredKeys(schema: GbnfJsonObjectSchema): ReadonlySet<string> | undefined {
    if (schema.allowOptionalProperties !== true || schema.required == null)
        return undefined;

    const properties = schema.properties ?? {};
    const required = new Set(schema.required);

    for (const key of required) {
        if (!Object.prototype.hasOwnProperty.call(properties, key))
            throw new Error("Unknown required property: " + JSON.stringify(key));
    }

    if (required.size < Object.keys(properties).length &&
        (schema.additionalProperties || schema.minProperties != null || schema.maxProperties != null))
        throw new Error("Optional fields require a closed object without minProperties or maxProperties");

    return required;
}
