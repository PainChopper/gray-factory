using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using GrayFactory.Mcp.Probe;

namespace GrayFactory.Mcp.Probe.Tests;

public class MetaFieldReaderTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("{}")]
    [InlineData("""{"other":"x"}""")]
    public void Read_KeyOrMetaAbsent_ReturnsMissingWithoutHash(string? metaJson)
    {
        MetaField field = MetaFieldReader.Read(ParseMeta(metaJson), "threadId");

        Assert.Equal(MetaFieldStatus.Missing, field.Status);
        Assert.Null(field.Sha256);
    }

    [Theory]
    [InlineData("""{"threadId":null}""")]
    [InlineData("""{"threadId":""}""")]
    [InlineData("""{"threadId":42}""")]
    [InlineData("""{"threadId":true}""")]
    [InlineData("""{"threadId":{"a":"b"}}""")]
    [InlineData("""{"threadId":["a"]}""")]
    public void Read_NullEmptyOrNonString_ReturnsInvalidWithoutHash(string metaJson)
    {
        MetaField field = MetaFieldReader.Read(ParseMeta(metaJson), "threadId");

        Assert.Equal(MetaFieldStatus.Invalid, field.Status);
        Assert.Null(field.Sha256);
    }

    [Theory]
    [InlineData("thread-1")]
    [InlineData("Привет, мир")]
    [InlineData("chat 🙂 é")]
    public void Read_NonEmptyString_ReturnsPresentWithSha256OfUtf8Bytes(string value)
    {
        JsonObject meta = new() { ["threadId"] = value };
        string expected = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

        MetaField field = MetaFieldReader.Read(meta, "threadId");

        Assert.Equal(MetaFieldStatus.Present, field.Status);
        Assert.Equal(expected, field.Sha256);
    }

    private static JsonObject? ParseMeta(string? json) => json is null ? null : JsonNode.Parse(json)!.AsObject();
}
