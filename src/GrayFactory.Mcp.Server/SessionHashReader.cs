using System.Security.Cryptography;
using System.Text;

namespace GrayFactory.Mcp.Server;

/// <summary>Pure conversion of a session ID text into its hash.</summary>
public static class SessionHashReader
{
    /// <summary>
    /// The SHA-256 of the UTF-8 bytes of <paramref name="text"/> as lowercase hexadecimal; <c>null</c> if there is no
    /// session ID: the value is absent or an empty string.
    /// </summary>
    public static string? Hash(string? text) =>
        string.IsNullOrEmpty(text) ? null : Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));
}
