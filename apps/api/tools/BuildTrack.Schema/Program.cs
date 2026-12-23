using System.Text;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

if (args.Length != 1)
    throw new ArgumentException("Supply the output SQL path. This tool never connects to a database.");

var options = new DbContextOptionsBuilder<ApplicationDbContext>()
    .UseNpgsql("Host=localhost;Database=schema_generation")
    .Options;
using var context = new ApplicationDbContext(options);
File.WriteAllText(Path.GetFullPath(args[0]), DatabaseBootstrap.Generate(context), new UTF8Encoding(false));
Console.WriteLine("Bootstrap generated from the EF model; no database connection was opened.");
