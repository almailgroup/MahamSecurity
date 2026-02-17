import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/logic/ticket_list_cubit.dart';
import 'package:security_saas/src/utils/enum.dart';

class SupportTicketShimmer extends StatelessWidget {
  const SupportTicketShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const CommonCard(
      child: Column(
        children: [
          Padding(
            padding: EdgeInsetsDirectional.only(start: Spacing.medium, end: Spacing.medium, top: Spacing.medium),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Flexible(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [TextShimmer(width: 100), Gap(Spacing.xSmall), TextShimmer(width: 200)],
                  ),
                ),
              ],
            ),
          ),
          Gap(Spacing.small),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Padding(
                padding: EdgeInsets.symmetric(vertical: Spacing.normal, horizontal: Spacing.normal),
                child: TextShimmer(width: 40),
              ),
              SizedBox(height: 50),
              Padding(
                padding: EdgeInsets.symmetric(vertical: Spacing.normal, horizontal: Spacing.normal),
                child: TextShimmer(width: 40),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class TicketStatus extends StatelessWidget {
  final String status;
  final SupportTicketType supportTicketType;

  const TicketStatus({super.key, required this.status, required this.supportTicketType});

  @override
  Widget build(BuildContext context) {
    return Material(
      borderRadius: BorderRadius.circular(8),
      color: switch (supportTicketType) {
        SupportTicketType.pending => StatusColor.of(context).pending,
        SupportTicketType.closed => context.colorScheme.error,
        SupportTicketType.responded => StatusColor.of(context).success,
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Spacing.xSmall, horizontal: Spacing.xMedium),
        child: Text(
          supportTicketType.getLocalizedValue().capitalize,
          style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onPrimary),
        ),
      ),
    );
  }
}

class NoTicketsView extends StatelessWidget {
  const NoTicketsView({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;

    return ListView(
      children: [
        Gap(context.height / 4),
        Container(
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: context.colorScheme.onSurfaceVariant.applyOpacity(0.55), width: 3),
          ),
          child: const Padding(
            padding: PaddingValue.large,
            child: SvgImageFromAsset(SvgIcons.icnTicket, fit: BoxFit.scaleDown),
          ),
        ),
        const Gap(Spacing.large),
        Align(
          alignment: Alignment.center,
          child: Text(
            AppLocalizations.of(context).noTicketsCreatedYet,
            style: theme.textTheme.titleLarge?.copyWith(color: theme.colorScheme.onSurface),
          ),
        ),
        const Gap(Spacing.normal),
        Padding(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.xxxLarge),
          child: ElevatedButton(
            style: ElevatedButtonPrimaryStyle(context),
            onPressed: () {
              context.push('${context.currentPath}/create-ticket').then((value) {
                if (value == true && context.mounted) {
                  return context.read<TicketListCubit>().onRefresh();
                }
              });
            },
            child: Text(AppLocalizations.of(context).createNewTicket),
          ),
        ),
      ],
    );
  }
}
