import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/widgets/widgets.dart';
import 'logic/instruction_bloc.dart';
import 'logic/instruction_event.dart';

class InstructionModel {
  final String title;
  final String subTitle;
  final DateTime createdAt;
  final bool isRead;

  const InstructionModel({required this.title, required this.subTitle, required this.createdAt, required this.isRead});
}

class InstructionScreen extends StatelessWidget {
  const InstructionScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => InstructionBloc()..add(SetInstructionList()),
      child: const _InstructionScreen(),
    );
  }
}

class _InstructionScreen extends StatefulWidget {
  const _InstructionScreen();

  @override
  State<_InstructionScreen> createState() => _InstructionScreenState();
}

class _InstructionScreenState extends State<_InstructionScreen> {
  @override
  @override
  Widget build(BuildContext context) {
    final theme = context.textTheme;

    final bool isLoading = context.select<InstructionBloc, bool>((bloc) => bloc.state.loading);

    final instructionList = context.select<InstructionBloc, List<InstructionModel>>(
      (bloc) => bloc.state.instructionList ?? [],
    );

    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).instruction),
      body:
          isLoading
              ? ListView.separated(
                padding: PaddingValue.large,
                itemBuilder: (context, index) => const _InstructionItemShimmer(),
                separatorBuilder: (context, index) => const Gap(Spacing.normal),
                itemCount: 20,
              )
              : ListView.separated(
                shrinkWrap: true,
                padding: PaddingValue.large,
                itemBuilder: (context, index) {
                  final creationLabel = instructionList[index].createdAt.toLocalString().creationLabel;
                  final timeAgoLabel = instructionList[index].createdAt.toLocalString().timeAgoLabel;
                  final previousLabelMatch =
                      index == 0
                          ? false
                          : creationLabel == instructionList[index - 1].createdAt.toLocalString().creationLabel;
                  final nextMatch =
                      index < (instructionList.length - 1)
                          ? creationLabel == instructionList[index + 1].createdAt.toLocalString().creationLabel
                          : false;

                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (!previousLabelMatch) ...[
                        if (index != 0) const Gap(Spacing.medium),
                        Text(creationLabel, style: theme.labelLarge),
                        const Gap(Spacing.medium),
                      ],
                      NotificationTile(timeAgo: timeAgoLabel, instructionModel: instructionList[index]),
                      if (nextMatch) const CommonDivider(color: AppColors.dividerColor, paddingSize: Spacing.medium),
                    ],
                  );
                },
                separatorBuilder: (context, index) => const Gap(Spacing.none),
                itemCount: instructionList.length,
              ),
    );
  }
}

class _InstructionItemShimmer extends StatelessWidget {
  const _InstructionItemShimmer();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: ListTile(
            leading: IconShimmer(),
            contentPadding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
            titleAlignment: ListTileTitleAlignment.titleHeight,
            title: TextShimmer(width: 120),
            subtitle: TextShimmer(),
          ),
        ),
      ),
    );
  }
}
