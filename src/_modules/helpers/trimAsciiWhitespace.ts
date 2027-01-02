// Scan from both ends. An unanchored trailing whitespace regex can
// retry at every character of a long internal run.
export function trimAsciiWhitespace(value: string, whitespace = '\t\n\f\r '): string {
    let start = 0;
    let end = value.length;
    while (start < end && whitespace.includes(value[start])) start++;
    while (end > start && whitespace.includes(value[end - 1])) end--;
    return value.slice(start, end);
}
