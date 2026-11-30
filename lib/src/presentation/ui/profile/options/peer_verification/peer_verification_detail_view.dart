import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/assign_peer_verification_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/logic/peer_verification_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/widgets/close_peer_verification_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart';
import 'package:security_saas/src/utils/enum.dart';

class PeerVerificationDetailScreen extends StatelessWidget {
  const PeerVerificationDetailScreen({super.key, required this.item});

  final PeerVerificationModel item;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.fromValue(userData?.userType);
    final canViewPhoto = peerVerificationCanViewPhoto(userType, permissions);
    final canClose = peerVerificationCanCloseRow(userType: userType, permissions: permissions, item: item);
    final canReassign =
        peerVerificationCanReassign(userType, permissions) && item.status == PeerVerificationStatusValue.failed;
    final reason = peerVerificationReasonLabel(l10n, item.failureReason);
    final photoUrl = canViewPhoto ? peerVerificationImageUrl(item.photoUrl) : '';

    return Scaffold(
      appBar: CustomAppBar(title: l10n.viewDetails),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.all(Spacing.large),
              children: [
                if (photoUrl.isNotEmpty) ...[
                  Text(l10n.peerVerificationPhoto, style: context.textTheme.labelSmall),
                  const Gap(Spacing.small),
                  GestureDetector(
                    onTap: () => _openPhoto(context, photoUrl),
                    child: ClipRRect(
                      borderRadius: ShapeBorderRadius.medium,
                      child: NetworkImageBuilder(
                        imageUrl: photoUrl,
                        height: 180,
                        width: 180,
                        fit: BoxFit.cover,
                        placeholderBuilder: (context) => const SizedBox(height: 180, width: 180),
                      ),
                    ),
                  ),
                  const Gap(Spacing.large),
                ],
                _Detail(label: l10n.employee, value: item.guard?.name),
                _Detail(label: l10n.peerVerificationColleague, value: item.colleagueNames),
                _Detail(label: l10n.assignedBy, value: item.assignedBy?.name),
                _Detail(label: l10n.siteName, value: item.site?.name),
                _Detail(label: l10n.deadline, value: formatPeerDate(item.deadlineAt, timezone)),
                _Detail(label: l10n.peerVerificationPhotoTime, value: formatPeerDate(item.capturedAt, timezone)),
                const Gap(Spacing.small),
                Text(l10n.status, style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.55))),
                const Gap(Spacing.xSmall),
                PeerVerificationStatusChip(status: item.status, reason: reason.isEmpty ? null : reason),
                if ((item.submitNote ?? '').isNotEmpty) ...[
                  const Gap(Spacing.medium),
                  _Detail(label: l10n.note, value: item.submitNote),
                ],
                if ((item.reviewNote ?? '').isNotEmpty) ...[
                  const Gap(Spacing.medium),
                  _Detail(label: l10n.peerVerificationReviewNote, value: item.reviewNote),
                  const Gap(Spacing.xLarge),
                ],
              ],
            ),
          ),
          if (canClose || canReassign)
            BottomButtonView(
              child: Row(
                children: [
                  if (canClose)
                    Expanded(
                      child: ElevatedButton(
                        style: ElevatedButtonSecondaryStyle(context),
                        onPressed: () => _close(context),
                        child: Text(l10n.close),
                      ),
                    ),
                  if (canClose && canReassign) const Gap(Spacing.small),
                  if (canReassign)
                    Expanded(
                      child: ElevatedButton(
                        style: ElevatedButtonPrimaryStyle(context),
                        onPressed: () => _reassign(context),
                        child: Text(l10n.assignPeerVerificationAgain),
                      ),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Future<void> _close(BuildContext context) async {
    final note = await showClosePeerVerificationSheet(context);
    if (note == null || !context.mounted) return;
    final bloc = context.read<PeerVerificationListBloc>();
    final closed = await bloc.closeRequest(id: item.id, reviewNote: note.isEmpty ? null : note);
    if (!context.mounted || !closed) return;
    showSuccessMessage(context: context, content: context.localizations.closed);
    Navigator.of(context).pop(true);
  }

  Future<void> _reassign(BuildContext context) async {
    final changed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => AssignPeerVerificationScreen(
          args: AssignPeerVerificationArgs(reassignId: item.id, guardId: item.guard?.id, guardName: item.guard?.name),
        ),
      ),
    );
    if (changed == true && context.mounted) {
      context.read<PeerVerificationListBloc>().add(const RefreshPaginationList());
      Navigator.of(context).pop(true);
    }
  }

  void _openPhoto(BuildContext context, String url) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => Scaffold(
          appBar: CustomAppBar(title: context.localizations.peerVerificationPhoto),
          body: Center(
            child: InteractiveViewer(
              child: NetworkImageBuilder(
                imageUrl: url,
                fit: BoxFit.contain,
                placeholderBuilder: (context) => const LoadingIndicator(),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Detail extends StatelessWidget {
  const _Detail({required this.label, required this.value});

  final String label;
  final String? value;

  @override
  Widget build(BuildContext context) {
    final text = value?.trim();
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.small),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.55))),
          const Gap(Spacing.xSmall),
          Text(text == null || text.isEmpty ? '—' : text, style: context.textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w500)),
        ],
      ),
    );
  }
}
