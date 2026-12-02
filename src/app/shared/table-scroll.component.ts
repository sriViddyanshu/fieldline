import { AfterViewChecked, Component, ElementRef, QueryList, ViewChild, ViewChildren } from "@angular/core";

@Component({
  selector: "fieldline-table-scroll",
  standalone: true,
  template: `
    <div #scrollbarWrap class="table-scrollbar-wrap">
      <div #scrollbar class="table-scrollbar" tabindex="0" role="region" aria-label="Horizontal table scrollbar"
        (scroll)="syncScroll($event)">
        <div #scrollbarContent class="table-scrollbar-content"></div>
      </div>
    </div>
    <div #tableViewport class="table-scroll-viewport" (scroll)="syncScroll($event)">
      <ng-content></ng-content>
    </div>
    <div #scrollbarWrap class="table-scrollbar-wrap table-scrollbar-wrap--bottom">
      <div #scrollbar class="table-scrollbar" tabindex="0" role="region" aria-label="Horizontal table scrollbar"
        (scroll)="syncScroll($event)">
        <div #scrollbarContent class="table-scrollbar-content"></div>
      </div>
    </div>
  `,
})
export class TableScrollComponent implements AfterViewChecked {
  @ViewChildren("scrollbarWrap") private scrollbarWraps!: QueryList<ElementRef<HTMLDivElement>>;
  @ViewChildren("scrollbar") private scrollbars!: QueryList<ElementRef<HTMLDivElement>>;
  @ViewChildren("scrollbarContent") private scrollbarContents!: QueryList<ElementRef<HTMLDivElement>>;
  @ViewChild("tableViewport", { static: true }) private tableViewport!: ElementRef<HTMLDivElement>;

  ngAfterViewChecked(): void {
    const viewport = this.tableViewport.nativeElement;
    const contentWidth = Math.max(viewport.clientWidth, viewport.scrollWidth);
    const width = `${contentWidth}px`;
    const hidden = contentWidth <= viewport.clientWidth + 1;
    this.scrollbarContents.forEach(({ nativeElement }) => {
      if (nativeElement.style.width !== width) nativeElement.style.width = width;
    });
    this.scrollbarWraps.forEach(({ nativeElement }) => {
      nativeElement.classList.toggle("table-scrollbar-wrap--hidden", hidden);
    });
    this.scrollbars.forEach(({ nativeElement }) => {
      if (nativeElement.scrollLeft !== viewport.scrollLeft) nativeElement.scrollLeft = viewport.scrollLeft;
    });
  }

  syncScroll(event: Event): void {
    const source = event.currentTarget as HTMLDivElement;
    const viewport = this.tableViewport.nativeElement;
    if (viewport.scrollLeft !== source.scrollLeft) viewport.scrollLeft = source.scrollLeft;
    this.scrollbars.forEach(({ nativeElement }) => {
      if (nativeElement !== source && nativeElement.scrollLeft !== source.scrollLeft) {
        nativeElement.scrollLeft = source.scrollLeft;
      }
    });
  }
}
