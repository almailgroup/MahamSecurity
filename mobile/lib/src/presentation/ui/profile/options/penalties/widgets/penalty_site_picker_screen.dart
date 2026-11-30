import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

class PenaltySitePickerScreen extends StatefulWidget {
  const PenaltySitePickerScreen({super.key, this.selectedSiteId});

  final String? selectedSiteId;

  @override
  State<PenaltySitePickerScreen> createState() => _PenaltySitePickerScreenState();
}

class _PenaltySitePickerScreenState extends State<PenaltySitePickerScreen> {
  final TextEditingController _searchController = TextEditingController();
  Timer? _debounce;

  List<SiteData> _sites = [];
  SiteData? _selectedSite;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _fetchSites('');
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _fetchSites(String query) async {
    setState(() => _loading = true);
    try {
      final sites = await RepositoryProvider.of<CompanyRepository>(context).getSiteList(
        page: 0,
        limit: 0,
        search: query.isEmpty ? null : query,
        isActive: ActiveStatus.active.value,
      );
      if (!mounted) return;
      setState(() {
        _sites = sites;
        final selectedId = _selectedSite?.id ?? widget.selectedSiteId;
        for (final site in sites) {
          if (site.id == selectedId) {
            _selectedSite = site;
            break;
          }
        }
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _sites = [];
        _loading = false;
      });
    }
  }

  void _onSearchChanged(String value) {
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      _fetchSites(value.trim());
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: l10n.sitesManagement),
      bottomNavigationBar: _sites.isNotEmpty
          ? BottomButtonView(
              child: ElevatedButton(
                style: ElevatedButtonPrimaryStyle(context),
                onPressed: _selectedSite == null ? null : () => context.pop(_selectedSite),
                child: Text(l10n.continueLabel, style: TextStyle(color: context.colorScheme.onPrimary)),
              ),
            )
          : null,
      body: SafeArea(
        child: Padding(
          padding: PaddingValue.normal,
          child: Column(
            children: [
              CommonTextField(
                controller: _searchController,
                hintText: l10n.searchHere,
                onChanged: _onSearchChanged,
              ),
              const Gap(Spacing.normal),
              if (_loading)
                const Expanded(child: Center(child: LoadingIndicator(size: 32)))
              else if (_sites.isEmpty)
                Expanded(
                  child: Center(
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                      title: l10n.noSiteAvailable,
                    ),
                  ),
                )
              else
                Expanded(
                  child: ListView.separated(
                    itemCount: _sites.length,
                    separatorBuilder: (_, _) => const Gap(Spacing.medium),
                    itemBuilder: (context, index) {
                      final site = _sites[index];
                      final selected = _selectedSite?.id == site.id;
                      return Container(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(Spacing.small),
                          border: Border.all(
                            color: selected
                                ? context.colorScheme.primary
                                : context.colorScheme.onPrimaryContainer.withValues(alpha: 0.25),
                          ),
                        ),
                        child: ListTile(
                          minTileHeight: 50,
                          horizontalTitleGap: 0,
                          contentPadding: EdgeInsets.zero,
                          title: Text(site.name?.trim().isNotEmpty == true ? site.name!.trim() : site.nameWithEmail),
                          leading: Checkbox(
                            value: selected,
                            side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                            activeColor: context.colorScheme.primary,
                            checkColor: context.colorScheme.onPrimary,
                            onChanged: (_) => setState(() => _selectedSite = site),
                          ),
                          onTap: () => setState(() => _selectedSite = site),
                        ),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
