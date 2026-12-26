namespace LibHub.API.Extensions;

internal static class DotEnvLoader
{
    public static void LoadGeminiApiKey(string contentRootPath)
    {
        var envFilePath = Path.GetFullPath(Path.Combine(contentRootPath, "..", "..", "..", ".env"));
        if (!File.Exists(envFilePath))
        {
            return;
        }

        foreach (var line in File.ReadLines(envFilePath))
        {
            var trimmedLine = line.Trim();
            if (trimmedLine.Length == 0 || trimmedLine.StartsWith('#'))
            {
                continue;
            }

            var separatorIndex = trimmedLine.IndexOf('=');
            if (separatorIndex < 0)
            {
                continue;
            }

            var key = trimmedLine[..separatorIndex].Trim();
            if (!key.Equals("GEMINI_API_KEY", StringComparison.Ordinal))
            {
                continue;
            }

            var value = trimmedLine[(separatorIndex + 1)..].Trim().Trim('"', '\'');
            if (!string.IsNullOrWhiteSpace(value))
            {
                Environment.SetEnvironmentVariable(key, value);
            }

            return;
        }
    }
}
