using System.Text.Json;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace SoundSight.Api.Data;

public class AppDb(DbContextOptions<AppDb> options) : IdentityDbContext<AppUser>(options), IDataProtectionKeyContext
{
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();
    public DbSet<Profile> Profiles => Set<Profile>();
    public DbSet<SoundClass> SoundClasses => Set<SoundClass>();
    public DbSet<CustomSoundPrototype> CustomSoundPrototypes => Set<CustomSoundPrototype>();
    public DbSet<AlertRule> AlertRules => Set<AlertRule>();
    public DbSet<SoundEvent> Events => Set<SoundEvent>();
    public DbSet<ViewerLink> ViewerLinks => Set<ViewerLink>();

    protected override void ConfigureConventions(ModelConfigurationBuilder c)
    {
        // SQLite (tests only) cannot sort or compare DateTimeOffset; store it as a sortable number there.
        if (Database.IsSqlite())
            c.Properties<DateTimeOffset>().HaveConversion<DateTimeOffsetToBinaryConverter>();
    }

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);

        b.Entity<Profile>(e =>
        {
            e.ToTable("profiles");
            e.Property(p => p.Name).HasMaxLength(60);
            e.HasOne<AppUser>().WithMany().HasForeignKey(p => p.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(p => p.Rules).WithOne().HasForeignKey(r => r.ProfileId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(p => p.UserId);
        });

        b.Entity<SoundClass>(e =>
        {
            e.ToTable("sound_classes");
            e.Property(s => s.Id).HasMaxLength(64);
            e.Property(s => s.Name).HasMaxLength(60);
            e.Property(s => s.Icon).HasMaxLength(16);
            e.HasOne<AppUser>().WithMany().HasForeignKey(s => s.OwnerUserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(s => s.Prototype).WithOne().HasForeignKey<CustomSoundPrototype>(p => p.SoundClassId)
                .OnDelete(DeleteBehavior.Cascade);
            e.HasData(BuiltInSounds.All);
        });

        b.Entity<CustomSoundPrototype>(e =>
        {
            e.ToTable("custom_sound_prototypes");
            if (Database.IsSqlite())
            {
                // SQLite (used in tests) has no array type; store the vector as JSON there.
                e.Property(p => p.Embedding).HasConversion(
                    v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                    v => JsonSerializer.Deserialize<float[]>(v, (JsonSerializerOptions?)null)!,
                    new ValueComparer<float[]>((a, c) => a!.SequenceEqual(c!), v => v.Length, v => v.ToArray()));
            }
        });

        b.Entity<AlertRule>(e =>
        {
            e.ToTable("alert_rules");
            e.HasIndex(r => new { r.ProfileId, r.SoundClassId }).IsUnique();
            e.HasOne<SoundClass>().WithMany().HasForeignKey(r => r.SoundClassId).OnDelete(DeleteBehavior.Cascade);
            e.Property(r => r.Priority).HasMaxLength(10);
            e.Property(r => r.Colour).HasMaxLength(9);
            e.ToTable(t =>
            {
                t.HasCheckConstraint("ck_alert_rules_threshold", "\"Threshold\" >= 0 AND \"Threshold\" <= 1");
                t.HasCheckConstraint("ck_alert_rules_priority", "\"Priority\" IN ('low','normal','critical')");
            });
        });

        b.Entity<SoundEvent>(e =>
        {
            e.ToTable("events");
            e.HasOne<AppUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.SoundClass).WithMany().HasForeignKey(x => x.SoundClassId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<Profile>().WithMany().HasForeignKey(x => x.ProfileId).OnDelete(DeleteBehavior.SetNull);
            // History and insights always filter by user and time.
            e.HasIndex(x => new { x.UserId, x.DetectedAt });
        });

        b.Entity<ViewerLink>(e =>
        {
            e.ToTable("viewer_links");
            e.HasOne(l => l.Owner).WithMany().HasForeignKey(l => l.OwnerUserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(l => l.Viewer).WithMany().HasForeignKey(l => l.ViewerUserId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(l => l.InviteCode).IsUnique();
            e.Property(l => l.Status).HasMaxLength(10);
        });
    }
}
