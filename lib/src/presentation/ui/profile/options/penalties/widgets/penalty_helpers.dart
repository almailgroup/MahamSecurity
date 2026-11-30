import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

void showPenaltyImagePreview(BuildContext context, String filePath) {
  final isLocal = filePath.isNotEmpty && File(filePath).existsSync();
  final imageUrl = isLocal
      ? filePath
      : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$filePath';

  showDialog<void>(
    context: context,
    builder: (dialogContext) {
      return Dialog(
        insetPadding: const EdgeInsets.all(Spacing.large),
        backgroundColor: Colors.transparent,
        child: Stack(
          alignment: Alignment.center,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: isLocal
                  ? Image.file(File(filePath), fit: BoxFit.contain)
                  : Image.network(
                      imageUrl,
                      fit: BoxFit.contain,
                      errorBuilder: (_, _, _) => const Padding(
                        padding: EdgeInsets.all(Spacing.xLarge),
                        child: Icon(Icons.broken_image_rounded, size: 48, color: Colors.white),
                      ),
                    ),
            ),
            Positioned(
              top: 8,
              right: 8,
              child: Material(
                color: Colors.black54,
                shape: const CircleBorder(),
                child: IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: MaterialLocalizations.of(dialogContext).closeButtonTooltip,
                  icon: const Icon(Icons.close, color: Colors.white, size: 22),
                  onPressed: () => Navigator.of(dialogContext).pop(),
                ),
              ),
            ),
          ],
        ),
      );
    },
  );
}

class PenaltyStatusHelper {
  PenaltyStatusHelper._();

  static const int pending = 1;
  static const int approved = 2;
  static const int rejected = 3;

  /// Payroll review lists pending and approved penalties together.
  static const String payrollReviewStatuses = 'PENDING,APPROVED';

  static String label(int? value) {
    switch (value) {
      case approved:
        return AppLocalizations.current.penaltyStatusApproved;
      case rejected:
        return AppLocalizations.current.penaltyStatusRejected;
      case revoked:
        return AppLocalizations.current.penaltyStatusRevoked;
      case pending:
      default:
        return AppLocalizations.current.penaltyStatusPending;
    }
  }

  static const int revoked = 4;

  static const filterValues = <int?>[null, pending, approved, rejected, revoked];

  static List<String> filterOptions() {
    return [
      AppLocalizations.current.all,
      label(pending),
      label(approved),
      label(rejected),
      label(revoked),
    ];
  }

  static Color color(int? value, BuildContext context) {
    switch (value) {
      case approved:
        return StatusColor.of(context).success;
      case rejected:
        return context.colorScheme.error;
      case revoked:
      case pending:
      default:
        return const Color(0xFFF5AF19);
    }
  }

  static int? statusFromLocalizedLabel(String selectedLabel) {
    if (selectedLabel == AppLocalizations.current.all) return null;
    for (final value in [pending, approved, rejected, revoked]) {
      if (label(value) == selectedLabel) return value;
    }
    return null;
  }

  static bool isPending(int? value) => value == null || value == pending;
}

/// Company and company roles with penalty review can revoke an approved penalty.
bool canReviewPenalties(UserType? userType, List<String> permissions) {
  if (userType == UserType.company) return true;
  if (userType == UserType.companyRole) {
    return permissions.contains(RolePermissionEnum.penaltyReview.key);
  }
  return false;
}
