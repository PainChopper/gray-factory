namespace GrayFactory.Board;

/// <summary>Which of the report sections that the board marks on a card are filled.</summary>
/// <param name="HasBlocked">The <c>## BLOCKED</c> section reports something.</param>
/// <param name="HasOutOfScope">The <c>## OUT_OF_SCOPE</c> section reports something.</param>
public readonly record struct ReportSections(bool HasBlocked, bool HasOutOfScope);
