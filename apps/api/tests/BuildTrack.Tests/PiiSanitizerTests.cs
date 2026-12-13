using System.Collections.Generic;
using BuildTrack.Application.Security;
using Xunit;

namespace BuildTrack.Tests;

public class PiiSanitizerTests
{
    [Fact]
    public void SanitizeTextForAiPrompt_MasksCpfCorrectly()
    {
        var input = "O operário João da Silva possui CPF 123.456.789-00 e trabalhou hoje.";
        var sanitized = PiiSanitizer.SanitizeTextForAiPrompt(input);

        Assert.DoesNotContain("123.456.789-00", sanitized);
        Assert.Contains("[CPF_REDACTED]", sanitized);
    }

    [Fact]
    public void SanitizeTextForAiPrompt_MasksEmailAndPhone()
    {
        var input = "Contato de compras: compras@construtora.com.br ou pelo telefone 19 98765-4321.";
        var sanitized = PiiSanitizer.SanitizeTextForAiPrompt(input);

        Assert.DoesNotContain("compras@construtora.com.br", sanitized);
        Assert.DoesNotContain("98765-4321", sanitized);
        Assert.Contains("[EMAIL_REDACTED]", sanitized);
        Assert.Contains("[PHONE_REDACTED]", sanitized);
    }

    [Fact]
    public void FormatAnonymizedCrewRoster_ReplacesNamesAndCpfWithFunctionalTags()
    {
        var workers = new List<(string FullName, string Trade, decimal ProductivityFactor)>
        {
            ("Carlos Eduardo Souza", "Pedreiro", 1.0m),
            ("Antônio Pereira", "Pedreiro", 0.95m),
            ("Manoel Gomes", "Servente", 1.05m)
        };

        var anonymized = PiiSanitizer.FormatAnonymizedCrewRoster(workers);

        Assert.DoesNotContain("Carlos", anonymized);
        Assert.DoesNotContain("Antônio", anonymized);
        Assert.DoesNotContain("Manoel", anonymized);

        Assert.Contains("Pedreiro #1", anonymized);
        Assert.Contains("Pedreiro #2", anonymized);
        Assert.Contains("Servente #1", anonymized);
    }
}
