using System.Text.RegularExpressions;

namespace BuildTrack.Application.Security;

public static class PiiSanitizer
{
    // Brazilian CPF Regex: 123.456.789-01 or 12345678901
    private static readonly Regex CpfRegex = new(
        @"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b",
        RegexOptions.Compiled
    );

    // Brazilian & General Phone Number Regex
    private static readonly Regex PhoneRegex = new(
        @"(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9\d{4}|\d{4})[-\s]?\d{4}\b",
        RegexOptions.Compiled
    );

    // Email Address Regex
    private static readonly Regex EmailRegex = new(
        @"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b",
        RegexOptions.Compiled
    );

    /// <summary>
    /// Sanitizes all personally identifiable information (PII) before sending prompts to external or local LLMs (LGPD compliance).
    /// </summary>
    public static string SanitizeTextForAiPrompt(string input)
    {
        if (string.IsNullOrEmpty(input)) return string.Empty;

        var text = input;

        // Mask CPFs
        text = CpfRegex.Replace(text, "[CPF_REDACTED]");

        // Mask Emails
        text = EmailRegex.Replace(text, "[EMAIL_REDACTED]");

        // Mask Phone Numbers
        text = PhoneRegex.Replace(text, "[PHONE_REDACTED]");

        return text;
    }

    /// <summary>
    /// Anonymizes a worker roster for AI schedule optimization prompts.
    /// Replaces real full names with functional role identifiers (e.g. "Armador #1", "Pedreiro #2").
    /// </summary>
    public static string FormatAnonymizedCrewRoster(IEnumerable<(string FullName, string Trade, decimal ProductivityFactor)> workers)
    {
        var list = workers.ToList();
        var tradeCounts = new Dictionary<string, int>();
        var lines = new List<string>();

        foreach (var w in list)
        {
            if (!tradeCounts.ContainsKey(w.Trade))
            {
                tradeCounts[w.Trade] = 0;
            }
            tradeCounts[w.Trade]++;

            var roleTag = $"{w.Trade} #{tradeCounts[w.Trade]}";
            lines.Add($"- {roleTag}: Fator de Produtividade = {w.ProductivityFactor:F2}");
        }

        return string.Join("\n", lines);
    }
}
