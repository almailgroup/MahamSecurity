import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart';

class PeerVerificationListItem extends StatelessWidget {
  const PeerVerificationListItem({
    super.key,
    required this.item,
    required this.timezone,
    required this.onTap,
    this.assigned = false,
  });

  final PeerVerificationModel item;
  final String? timezone;
  final VoidCallback onTap;
  final bool assigned;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final reason = peerVerificationReasonLabel(l10n, item.failureReason);
    return CommonCard(
      padding: const EdgeInsets.all(Spacing.medium),
      child: InkWell(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    item.guard?.name?.trim().isNotEmpty == true ? item.guard!.name! : '—',
                    style: textTheme.titleMedium,
                  ),
                ),
                if (!assigned) PeerVerificationStatusChip(status: item.status, reason: reason.isEmpty ? null : reason),
              ],
            ),
            const Gap(Spacing.small),
            _Line(label: l10n.siteName, value: item.site?.name),
            if (!assigned) _Line(label: l10n.peerVerificationColleague, value: item.colleagueNames),
            if (!assigned) _Line(label: l10n.assignedBy, value: item.assignedBy?.name),
            _Line(label: l10n.deadline, value: formatPeerDate(item.deadlineAt, timezone)),
          ],
        ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({required this.label, required this.value});

  final String label;
  final String? value;

  @override
  Widget build(BuildContext context) {
    final text = value?.trim();
    if (text == null || text.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.xSmall),
      child: Text.rich(
        TextSpan(
          text: '$label: ',
          style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.55)),
          children: [
            TextSpan(
              text: text,
              style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500),
            ),
          ],
        ),
      ),
    );
  }
}
