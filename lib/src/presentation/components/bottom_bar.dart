import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/logic/main_navigation.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../logic/user_profile/user_profile_bloc.dart';
import '../resources/resources.dart';
import 'components.dart';

class AppBottomBar extends StatelessWidget {
  const AppBottomBar({super.key});

  @override
  Widget build(BuildContext context) {
    final mainCubit = context.read<MainNavigationBloc>();
    UserData? userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);

    return Container(
      padding: EdgeInsets.only(bottom: context.bottomPadding),
      height: 70 + context.bottomPadding,
      decoration: BoxDecoration(
        color: context.colorScheme.primary,
        borderRadius: ShapeBorderRadius.medium.copyWith(bottomRight: RadiusValues.none, bottomLeft: RadiusValues.none),
        boxShadow: const [BoxShadow(color: Colors.black12, blurRadius: 50)],
      ),
      child: BlocSelector<MainNavigationBloc, MainNavigationState, ({MainNavDestination destination})>(
        selector: (state) => (destination: state.destination),
        builder: (context, state) {
          UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

          return Row(
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: [
              BottomBarMenuGroup(
                icon: SvgIcons.icnHome,
                selectIcon: SvgIcons.icnHomeFill,
                mainDrawerOption: MainNavDestination.home,
                currentDrawerOption: state.destination,
                onPressed: (mainDrawerOption) => mainCubit.add(MainNavigationDestinationChanged(mainDrawerOption)),
              ),
              if (userType == UserType.guard) ...[
                BottomBarMenuGroup(
                  icon: SvgIcons.icnTask,
                  selectIcon: SvgIcons.icnTaskFill,
                  mainDrawerOption: MainNavDestination.tasks,
                  currentDrawerOption: state.destination,
                  onPressed: (mainDrawerOption) => mainCubit.add(MainNavigationDestinationChanged(mainDrawerOption)),
                ),
              ],
              if (userType == UserType.guard) ...[
                BottomBarMenuGroup(
                  icon: SvgIcons.icnShift,
                  selectIcon: SvgIcons.icnShiftFill,
                  mainDrawerOption: MainNavDestination.shift,
                  currentDrawerOption: state.destination,
                  onPressed: (mainDrawerOption) => mainCubit.add(MainNavigationDestinationChanged(mainDrawerOption)),
                ),
              ],
              if (userType == UserType.company || {UserType.supervisor}.contains(userType)) ...[
                BottomBarMenuGroup(
                  icon: SvgIcons.icnShift,
                  selectIcon: SvgIcons.icnShiftFill,
                  mainDrawerOption: MainNavDestination.shifting,
                  currentDrawerOption: state.destination,
                  onPressed: (mainDrawerOption) => mainCubit.add(MainNavigationDestinationChanged(mainDrawerOption)),
                ),
              ],
              if (userType == UserType.company || {UserType.supervisor}.contains(userType)) ...[
                BottomBarMenuGroup(
                  icon: SvgIcons.icnInstruction,
                  selectIcon: SvgIcons.icnInstructionFill,
                  mainDrawerOption: MainNavDestination.instruction,
                  currentDrawerOption: state.destination,
                  onPressed: (mainDrawerOption) => mainCubit.add(MainNavigationDestinationChanged(mainDrawerOption)),
                ),
              ],
              BottomBarMenuGroup(
                icon: SvgIcons.icnSetting,
                selectIcon: SvgIcons.icnSettingFill,
                mainDrawerOption: MainNavDestination.setting,
                currentDrawerOption: state.destination,
                onPressed: (mainDrawerOption) => mainCubit.add(MainNavigationDestinationChanged(mainDrawerOption)),
              ),
            ],
          );
        },
      ),
    );
  }
}

class BottomBarMenuGroup extends StatelessWidget {
  const BottomBarMenuGroup({
    super.key,
    required this.icon,
    required this.selectIcon,
    this.onPressed,
    required this.mainDrawerOption,
    required this.currentDrawerOption,
    this.badgeCount,
  });

  final String icon;
  final int? badgeCount;
  final String selectIcon;
  final void Function(MainNavDestination mainDrawerOption)? onPressed;
  final MainNavDestination mainDrawerOption;
  final MainNavDestination currentDrawerOption;

  @override
  Widget build(BuildContext context) {
    final selected = currentDrawerOption == mainDrawerOption;
    return InkWell(
      onTap: () => onPressed?.call(mainDrawerOption),
      child: Container(
        width:
            ((currentDrawerOption.value == MainNavDestination.tasks.value ||
                    currentDrawerOption.value == MainNavDestination.instruction.value ||
                    currentDrawerOption.value == MainNavDestination.shifting.value) &&
                selected)
            ? 90
            : 50,
        height: 70,
        color: Colors.transparent,
        alignment: Alignment.center,
        child: Badge(
          offset: const Offset(5, -5),
          label: Text(
            badgeCount.toString(),
            style: context.theme.textTheme.headlineSmall?.copyWith(color: context.colorScheme.surface, fontSize: 8),
            textAlign: TextAlign.center,
          ),
          isLabelVisible: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: selected ? MainAxisAlignment.end : MainAxisAlignment.center,
            children: [
              SvgImageFromAsset.square(
                color: context.colorScheme.onPrimary,
                selected ? selectIcon : icon,
                size: 24,
                fit: BoxFit.cover,
              ),
              if (selected) ...[
                const Gap(Spacing.xSmall + 1),
                Flexible(
                  child: Text(
                    currentDrawerOption.getLocalizedValue().capitalize,
                    style: context.theme.textTheme.bodySmall?.copyWith(color: context.colorScheme.onPrimary),
                  ),
                ),
                const Gap(Spacing.xSmall + 1),

                Container(
                  width: 14,
                  height: 7,
                  decoration: BoxDecoration(
                    color: context.colorScheme.onPrimary,
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(Spacing.large)),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
