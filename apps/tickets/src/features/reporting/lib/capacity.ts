// No staffing-capacity field exists anywhere in the backend — like the SLA-hours
// policy, this is a disclosed stand-in constant (agreed with the product owner)
// so the workload bars have a real target to compare against, rather than an
// unbounded bar with no sense of "how loaded is loaded." Replace with a real
// per-person capacity field the moment one exists.
export const DEFAULT_CAPACITY = 10;
